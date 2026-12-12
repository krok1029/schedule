import type { AuthFailureCode } from "@schedule/application";

const messages: Record<AuthFailureCode, string> = {
  "invalid-email": "請輸入有效的 Email。",
  "missing-password": "請輸入密碼。",
  "invalid-credentials": "Email 或密碼不正確，請再試一次。",
  "session-expired": "登入已失效，請重新登入。",
  "rate-limited": "嘗試次數過多，請稍後再試。",
  unavailable: "目前無法連線或驗證登入，請檢查網路後重試。",
  "sign-out-unconfirmed": "已關閉此頁面的存取；伺服器登出未確認，請檢查網路後重試。",
};
export function authMessage(code: AuthFailureCode | null): string {
  return code ? messages[code] : "";
}
