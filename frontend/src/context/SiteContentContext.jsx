import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import * as defaults from "../data/site";
const Context = createContext(null);
export function SiteContentProvider({children}) {
  const [content, setContent] = useState({});
  const [status, setStatus] = useState("loading");
  const refresh = useCallback(async () => {
    try {const {data}=await api.get("/site-content"); setContent(data.content || {}); setStatus("ready");}
    catch {setStatus("offline");}
  }, []);
  useEffect(() => {refresh();}, [refresh]);
  const value=useMemo(() => {
    const paymentDetails = { ...defaults.paymentDetails };
    for (const key of Object.keys(defaults.paymentDetails)) {
      if (typeof content.paymentDetails?.[key] === "string") {
        paymentDetails[key] = content.paymentDetails[key];
      }
    }
    const bankReady = Boolean(
      paymentDetails.bankName.trim() && paymentDetails.accountTitle.trim() &&
      (paymentDetails.accountNumber.trim() || paymentDetails.iban.trim()),
    );
    
    
    
    
    const legacyMethodWording = /reception|at the hotel|demo|test card|gateway not connected/i;
    const canonicalMethodCodes = new Set(["easypaisa", "jazzcash", "card"]);
    const hasPublishedMethods = Array.isArray(content.paymentMethods) && content.paymentMethods.length > 0;
    const storedMethods = hasPublishedMethods ? content.paymentMethods : defaults.paymentMethods;
    const methodMap = new Map();
    for (const method of defaults.paymentMethods) {
      if (method && typeof method === "object" && method.code) methodMap.set(method.code, method);
    }
    for (const method of storedMethods) {
      if (!method || typeof method !== "object" || !method.code) continue;
      if (canonicalMethodCodes.has(method.code) && legacyMethodWording.test(`${method.label || ""} ${method.description || ""}`)) continue;
      const mergedMethod = { ...methodMap.get(method.code), ...method };
      
      
      if (canonicalMethodCodes.has(method.code)) mergedMethod.enabled = true;
      methodMap.set(method.code, mergedMethod);
    }
    const usableStoredMethods = Array.from(methodMap.values()).filter((method) =>
      method.code !== "bank_transfer" || bankReady,
    );
    const safeMethods = usableStoredMethods;
    const paymentMethods = safeMethods;
    const safeCopy = { ...(content.copy && typeof content.copy === "object" ? content.copy : {}) };
    const paymentCopyReplacements = {
      "Legal.f5f5b64993": "Online card checkout, Easypaisa and JazzCash are available during booking. Every reservation is confirmed with an advance payment. Payments are processed securely — never share full card numbers or security codes through website messages.",
      "RoomDetails.e24c79cffd": "Payment options are shown during booking. Choose how much you would like to pay in advance with Easypaisa, JazzCash or card checkout — the remaining balance is settled at the hotel.",
    };
    for (const [key, replacement] of Object.entries(paymentCopyReplacements)) {
      if (typeof safeCopy[key] === "string" && /online card (checkout|payments).*?(not currently|not enabled|not processed)|demo payment|test card/i.test(safeCopy[key])) {
        safeCopy[key] = replacement;
      }
    }
    const olderPaymentKey = "Legal.98bd7026b4";
    if (typeof safeCopy[olderPaymentKey] === "string" && /online card (checkout|payments).*?(not currently|not enabled|not processed)/i.test(safeCopy[olderPaymentKey])) {
      safeCopy[olderPaymentKey] = paymentCopyReplacements["Legal.f5f5b64993"];
    }
    const storedPlans = Array.isArray(content.paymentPlans) && content.paymentPlans.length
      ? content.paymentPlans
      : defaults.paymentPlans;
    
    
    
    
    
    
    const legacyPlanWording = /after the hotel confirms|before arrival|requested deposit|at the hotel reception/i;
    const shareOf = (plan) => {
      const value = Math.round(Number(plan && plan.depositPercentage));
      return Number.isFinite(value) ? value : null;
    };
    const planMap = new Map();
    for (const plan of defaults.paymentPlans) {
      const share = shareOf(plan);
      if (share !== null && !planMap.has(share)) planMap.set(share, plan);
    }
    for (const plan of storedPlans) {
      const share = shareOf(plan);
      if (!plan || typeof plan !== "object" || typeof plan.code !== "string" || share === null) continue;
      if (legacyPlanWording.test(`${plan.label || ""} ${plan.description || ""}`)) continue;
      planMap.set(share, plan);
    }
    const paymentPlans = Array.from(planMap.values()).filter((plan) => plan && typeof plan === "object");

    return ({
      ...defaults, ...content,
      hotel: {...defaults.hotel, ...(content.hotel && typeof content.hotel === "object" ? content.hotel : {})},
      images: {...defaults.images, ...(content.images && typeof content.images === "object" ? content.images : {})},
      
      
      gallery: Array.isArray(content.gallery) ? content.gallery : defaults.gallery,
      paymentMethods,
      paymentDetails,
      paymentPlans,
      text: (key, fallback) => safeCopy[key] ?? fallback,
      content, status, refresh, setContent,
    });
  }, [content,status,refresh]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSiteContent() {return useContext(Context);}
