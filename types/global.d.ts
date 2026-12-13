import { RecaptchaVerifier } from "firebase/auth";

export interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (response: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    recaptchaVerifier: RecaptchaVerifier;
    Razorpay: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}
