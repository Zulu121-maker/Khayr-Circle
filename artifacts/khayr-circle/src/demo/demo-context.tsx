import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuth, useClerk } from '@clerk/react';
import { Link, useLocation } from 'wouter';
import { LogOut, RotateCcw, Shield, Sparkles, UserCheck } from 'lucide-react';
import { bumpSessionEpoch, setRequestInterceptor } from '@workspace/api-client-react';
import { basePath } from '@/lib/member';
import { useToast } from '@/hooks/use-toast';
import { demoApiInterceptor } from './demo-router';
import {
  isDemoStorageUnavailable,
  loadDemoState,
  readStoredDemoActive,
  resetDemoState,
  setDemoActiveFlag,
  updateDemoState,
} from './demo-store';

export interface DemoModeContextValue {
  isDemo: boolean;
  demoInstanceId: number;
  storageFallbackActive: boolean;
  simulatedReviewer: boolean;
  setSimulatedReviewer: (enabled: boolean) => void;
  enterDemo: (options?: { startWithOnboarding?: boolean; redirectTo?: string }) => void;
  resetDemo: (options?: { startWithOnboarding?: boolean }) => void;
  exitDemo: (options?: { redirectTo?: string }) => void;
}

const DemoModeContext = createContext<DemoModeContextValue | null>(null);

function createDemoQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export function DemoModeProvider({
  realQueryClient,
  children,
}: {
  realQueryClient: QueryClient;
  children: ReactNode;
}) {
  const [, setLocation] = useLocation();
  const [isDemo, setIsDemo] = useState<boolean>(() => {
    const active = readStoredDemoActive();
    if (active) {
      loadDemoState();
      setRequestInterceptor(demoApiInterceptor);
    }
    return active;
  });
  const [demoInstanceId, setDemoInstanceId] = useState<number>(1);
  const [simulatedReviewer, setSimulatedReviewerState] = useState<boolean>(() =>
    readStoredDemoActive() ? loadDemoState().simulatedReviewer : false,
  );
  const demoClientRef = useRef<QueryClient>(createDemoQueryClient());

  const setSimulatedReviewer = useCallback((enabled: boolean) => {
    updateDemoState((draft) => {
      draft.simulatedReviewer = enabled;
    });
    setSimulatedReviewerState(enabled);
    void demoClientRef.current.invalidateQueries();
  }, []);

  const enterDemo = useCallback(
    (options: { startWithOnboarding?: boolean; redirectTo?: string } = {}) => {
      // Cancel any in-flight queries on the real client and previous demo client
      // without wiping the real authenticated user's cached state on exit.
      void realQueryClient.cancelQueries();
      void demoClientRef.current.cancelQueries();
      demoClientRef.current.clear();

      setDemoActiveFlag(true);
      if (options.startWithOnboarding) {
        resetDemoState({ onboardingComplete: false });
      } else {
        loadDemoState();
      }
      // Always open the interactive demo in ordinary member mode.
      updateDemoState((draft) => {
        draft.simulatedReviewer = false;
      });

      // Activate fail-closed interceptor synchronously (bumps session epoch).
      setRequestInterceptor(demoApiInterceptor);
      demoClientRef.current = createDemoQueryClient();
      setSimulatedReviewerState(false);
      setIsDemo(true);
      setDemoInstanceId((n) => n + 1);

      const target = options.redirectTo ?? (options.startWithOnboarding ? '/onboarding' : '/dashboard');
      setLocation(target);
    },
    [realQueryClient, setLocation],
  );

  const resetDemo = useCallback(
    (options: { startWithOnboarding?: boolean } = {}) => {
      bumpSessionEpoch();
      void demoClientRef.current.cancelQueries();
      demoClientRef.current.clear();

      setDemoActiveFlag(true);
      resetDemoState({ onboardingComplete: !(options.startWithOnboarding ?? false) });
      setSimulatedReviewerState(false);
      setRequestInterceptor(demoApiInterceptor);
      demoClientRef.current = createDemoQueryClient();
      setDemoInstanceId((n) => n + 1);

      if (options.startWithOnboarding) {
        setLocation('/onboarding');
      }
    },
    [setLocation],
  );

  const exitDemo = useCallback(
    (options: { redirectTo?: string } = {}) => {
      void demoClientRef.current.cancelQueries();
      demoClientRef.current.clear();

      setDemoActiveFlag(false);
      // Clear interceptor synchronously (bumps session epoch so stale demo responses are discarded).
      setRequestInterceptor(null);
      demoClientRef.current = createDemoQueryClient();
      setSimulatedReviewerState(false);
      setIsDemo(false);
      setDemoInstanceId((n) => n + 1);

      setLocation(options.redirectTo ?? '/');
    },
    [setLocation],
  );

  const value = useMemo<DemoModeContextValue>(
    () => ({
      isDemo,
      demoInstanceId,
      storageFallbackActive: isDemoStorageUnavailable(),
      simulatedReviewer,
      setSimulatedReviewer,
      enterDemo,
      resetDemo,
      exitDemo,
    }),
    [isDemo, demoInstanceId, simulatedReviewer, setSimulatedReviewer, enterDemo, resetDemo, exitDemo],
  );

  const activeClient = isDemo ? demoClientRef.current : realQueryClient;

  return (
    <DemoModeContext.Provider value={value}>
      <QueryClientProvider key={isDemo ? `demo-${demoInstanceId}` : 'real'} client={activeClient}>
        {children}
      </QueryClientProvider>
    </DemoModeContext.Provider>
  );
}

export function useDemoMode(): DemoModeContextValue {
  const ctx = useContext(DemoModeContext);
  if (!ctx) {
    throw new Error('useDemoMode must be used within DemoModeProvider');
  }
  return ctx;
}

/**
 * Drop-in auth adapter for MemberGate, MemberShell, and CircleJoinPage.
 * When Demo Mode is active, short-circuits Clerk state so real credentials
 * and sessions are never read, mutated, or required.
 */
export function useDemoSafeAuth() {
  const demo = useDemoMode();
  const clerkAuth = useAuth();
  const clerk = useClerk();

  if (demo.isDemo) {
    return {
      isLoaded: true,
      isSignedIn: true,
      isDemo: true,
      signOut: async () => {
        demo.exitDemo({ redirectTo: '/' });
      },
    };
  }

  return {
    isLoaded: clerkAuth.isLoaded,
    isSignedIn: !!clerkAuth.isSignedIn,
    isDemo: false,
    signOut: async () => {
      await clerk.signOut({ redirectUrl: basePath || '/' });
    },
  };
}

export function DemoBanner() {
  const { isDemo, simulatedReviewer, setSimulatedReviewer, resetDemo, exitDemo } = useDemoMode();
  const { toast } = useToast();

  if (!isDemo) return null;

  return (
    <div
      role="region"
      aria-label="Interactive demonstration controls"
      data-testid="banner-interactive-demo"
      style={{
        background: '#07241d',
        color: '#f8f5ed',
        borderBottom: '1px solid rgba(212, 183, 125, 0.35)',
        padding: '10px 18px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px 16px',
        fontSize: '13px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            background: 'rgba(212, 183, 125, 0.16)',
            border: '1px solid rgba(212, 183, 125, 0.45)',
            color: '#e5cc99',
            borderRadius: 999,
            padding: '2px 10px',
            fontWeight: 700,
            fontSize: 11,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}
        >
          <Sparkles size={12} /> Interactive Demo
        </span>
        <span style={{ color: '#e6dfd0' }}>
          Fictional Barrie community · Local browser session only · Zero production data touched.
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          data-testid="button-demo-perspective"
          onClick={() => {
            const next = !simulatedReviewer;
            setSimulatedReviewer(next);
            toast({
              title: next ? 'Simulated Reviewer View enabled' : 'Returned to Ordinary Member View',
              description: next
                ? 'Demo-only governance & review queues are unlocked locally. Grants zero real administrative permissions.'
                : 'Administrative & reviewer queues are now denied by default, matching ordinary member access.',
            });
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            borderRadius: 6,
            border: simulatedReviewer
              ? '1px solid #d4b77d'
              : '1px solid rgba(212, 183, 125, 0.35)',
            background: simulatedReviewer ? 'rgba(212, 183, 125, 0.22)' : 'transparent',
            color: simulatedReviewer ? '#f3dfa8' : '#f8f5ed',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          <Shield size={13} /> {simulatedReviewer ? 'View: Simulated Reviewer (No Real Admin)' : 'View: Member · Switch to Reviewer'}
        </button>
        <Link
          href="/demo/sign-in"
          data-testid="button-demo-replay-onboarding"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            borderRadius: 6,
            border: '1px solid rgba(212, 183, 125, 0.35)',
            color: '#f8f5ed',
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          <UserCheck size={13} /> Replay Sign-In &amp; Onboarding
        </Link>
        <button
          type="button"
          data-testid="button-demo-reset"
          onClick={() => {
            resetDemo();
            toast({
              title: 'Demo session reset',
              description: 'Fictional Barrie community data has been restored to its initial state.',
            });
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 10px',
            borderRadius: 6,
            border: '1px solid rgba(212, 183, 125, 0.35)',
            background: 'transparent',
            color: '#f8f5ed',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: 12,
          }}
        >
          <RotateCcw size={13} /> Reset Demo
        </button>
        <Link
          href="/demo"
          data-testid="link-demo-guided-tour"
          style={{
            color: '#d4b77d',
            textDecoration: 'underline',
            textUnderlineOffset: 3,
            fontWeight: 600,
            fontSize: 12,
            padding: '0 4px',
          }}
        >
          Judge Guided Tour
        </Link>
        <button
          type="button"
          data-testid="button-demo-exit"
          onClick={() => exitDemo({ redirectTo: '/' })}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '5px 11px',
            borderRadius: 6,
            border: 'none',
            background: '#d4b77d',
            color: '#07241d',
            cursor: 'pointer',
            fontWeight: 700,
            fontSize: 12,
          }}
        >
          <LogOut size={13} /> Exit Demo
        </button>
      </div>
    </div>
  );
}
