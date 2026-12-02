import Link from "next/link";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowLeft, ArrowRight, ChartNoAxesColumn, Check, ClipboardList, Compass, Eye, EyeOff, LayoutDashboard, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Brand } from "../../components/site-shell";
import styles from "./sign-in.module.css";

type SignInProps = {
  register: boolean;
  busy: boolean;
  error: string;
  options?: { google: boolean; sandbox: boolean };
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onModeChange: () => void;
};

const ease = [0.22, 1, 0.36, 1] as const;
const layoutTransition = { layout: { duration: 0.3, ease } };
const previewEntrance: Variants = {
  hidden: { opacity: 0, x: 12 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.5, ease, delayChildren: 0.14, staggerChildren: 0.09 } },
};
const previewDetail: Variants = {
  hidden: { opacity: 0, y: 9 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease, staggerChildren: 0.065 } },
};

function WorkspacePreview({ reducedMotion }: { reducedMotion: boolean }) {
  return <motion.aside className={styles.preview} aria-label="Example of the founder workspace" data-auth-motion
    variants={previewEntrance} initial={reducedMotion ? false : "hidden"} animate="shown">
    <motion.div className={styles.previewIntro} variants={previewDetail} data-auth-motion>
      <p>Opportunity discovery</p>
      <h2>Find your next <em>business opportunity.</em></h2>
      <span>Explore buyer signals, compare ideas, and decide what to build.</span>
    </motion.div>

    <motion.div className={styles.previewWindow} aria-hidden="true" variants={previewDetail} data-auth-motion>
      <div className={styles.windowBar}>
        <span><Compass size={15} /> Agentic OS</span>
        <span className={styles.windowDots}><i /><i /><i /></span>
      </div>
      <div className={styles.windowBody}>
        <div className={styles.previewNav}>
          <span className={styles.navActive}><LayoutDashboard size={13} /> Overview</span>
          <span><Search size={13} /> Evidence</span>
          <span><ChartNoAxesColumn size={13} /> Scorecard</span>
          <span><ClipboardList size={13} /> Founder memo</span>
        </div>
        <div className={styles.previewContent}>
          <div className={styles.previewHeading}><strong>Founder workspace</strong><span>Example run</span></div>
          <p>Workflow automation for service teams</p>
          <motion.div className={styles.metrics} variants={previewDetail} data-auth-motion>
            <div><small>Buyer signals</small><strong>12</strong></div>
            <div><small>Opportunity score</small><strong>82<span> / 100</span></strong></div>
          </motion.div>
          <motion.div className={styles.evidence} variants={previewDetail} data-auth-motion>
            <strong>Evidence summary</strong>
            <div><span>Repeated manual handoffs</span><span className={styles.signal}>Strong signal</span></div>
            <div><span>Demand for faster onboarding</span><span className={styles.signal}>Strong signal</span></div>
            <div><span>Willingness to pay</span><span className={styles.review}>Needs review</span></div>
          </motion.div>
          <motion.div className={styles.checkpoint} variants={previewDetail} data-auth-motion><Check size={14} /> Founder checkpoint ready</motion.div>
        </div>
      </div>
    </motion.div>
  </motion.aside>;
}

export default function SignIn({ register, busy, error, options, onSubmit, onModeChange }: SignInProps) {
  const [visible, setVisible] = useState(false);
  const reducedMotion = Boolean(useReducedMotion());
  const layout = reducedMotion ? false : "position";

  function changeMode() {
    setVisible(false);
    onModeChange();
  }

  return <main className={styles.screen}>
    <div className={styles.frame}>
      <motion.section className={styles.formPanel} aria-labelledby="auth-title" data-auth-motion
        initial={reducedMotion ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.48, ease }}>
        <div className={styles.brand}><Brand /></div>
        <div className={styles.formContent}>
          <motion.div key={register ? "signup" : "signin"} data-auth-motion
            initial={reducedMotion ? false : { opacity: 0, y: register ? 7 : -7 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
            <h1 id="auth-title">{register ? "Create your account" : "Sign in to your workspace"}</h1>
            <p className={styles.subtitle}>{register ? "Get started with Agentic OS." : "Welcome back to Agentic OS."}</p>
          </motion.div>

          <motion.div className={styles.providers} layout={layout} transition={layoutTransition} data-auth-motion>
            {options?.google
              ? <a className={styles.provider} href="/api/v1/auth/oauth2/google/login"><span className={styles.googleMark} aria-hidden="true">G</span>Continue with Google</a>
              : <button className={styles.provider} type="button" disabled title={options ? "Google sign-in hasn't been configured." : "Checking Google sign-in availability."}><span className={styles.googleMark} aria-hidden="true">G</span>Continue with Google</button>}
            {options?.sandbox && <a className={styles.provider} href="/api/v1/auth/oauth2/sandbox/login">Try demo sign-in</a>}
          </motion.div>

          <motion.div className={styles.separator} layout={layout} transition={layoutTransition} data-auth-motion><span>or use email</span></motion.div>
          <form className={styles.form} onSubmit={onSubmit} aria-busy={busy}>
            {register && <motion.label className={styles.field} data-auth-motion
              initial={reducedMotion ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: reducedMotion ? 0 : 0.07, ease }}>
              Full name<input name="full_name" autoComplete="name" maxLength={100} placeholder="Your full name" required />
            </motion.label>}
            <motion.label className={styles.field} layout={layout} transition={layoutTransition} data-auth-motion>Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></motion.label>
            <motion.div className={styles.field} layout={layout} transition={layoutTransition} data-auth-motion>
              <label htmlFor="workspace-password">Password</label>
              <div className={styles.password}>
                <input id="workspace-password" name="password" type={visible ? "text" : "password"} autoComplete={register ? "new-password" : "current-password"} placeholder={register ? "At least 12 characters" : "Enter your password"} minLength={register ? 12 : undefined} maxLength={128} required />
                <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </motion.div>
            {error && <motion.p className={styles.error} role="alert" data-auth-motion
              initial={reducedMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.18 }}>{error}</motion.p>}
            <motion.button className={styles.submit} type="submit" disabled={busy} layout={layout} transition={layoutTransition} data-auth-motion>
              <span>{busy ? "Please wait..." : register ? "Create account" : "Sign in"}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </motion.button>
          </form>

          <motion.p className={styles.switchMode} layout={layout} transition={layoutTransition} data-auth-motion>
            {register ? "Already have an account?" : "New to Agentic OS?"}{" "}
            <button type="button" onClick={changeMode} disabled={busy}>{register ? "Sign in" : "Create an account"}</button>
          </motion.p>
        </div>
        <Link href="/" className={styles.back}><ArrowLeft size={15} aria-hidden="true" /> Back to home</Link>
      </motion.section>
      <WorkspacePreview reducedMotion={reducedMotion} />
    </div>
  </main>;
}
