import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useAkrmna } from '../context/AkrmnaContext.tsx';
import { safeHref } from '../utils/akrmnaHelpers.ts';

interface ParsedWidgetConfig {
  sdkSrc: string;
  widgetCode: string;
  previewToken: string;
  buttonLabel: string;
}

declare global {
  interface Window {
    AliradaPayWidget?: {
      open?: (opts: {
        widgetCode: string;
        previewToken: string;
        autoRedirect?: boolean;
        targetUid?: string;
        amount?: number;
        onSuccess?: (tx: Record<string, unknown>) => void;
        onTrigger?: (trg: Record<string, unknown>) => void;
      }) => void;
    };
  }
}

function parseAliradaWidgetHtml(rawHtml: string, fallbackLabel: string): ParsedWidgetConfig {
  const result: ParsedWidgetConfig = {
    sdkSrc: 'https://alirada.com/c2p-sdk.js',
    widgetCode: '',
    previewToken: '',
    buttonLabel: fallbackLabel,
  };
  if (!rawHtml || typeof DOMParser === 'undefined') return result;

  try {
    const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
    const scripts = Array.from(doc.querySelectorAll('script[src]'));
    for (const sc of scripts) {
      const src = sc.getAttribute('src')?.trim() || '';
      if (src.startsWith('https://alirada.com/')) {
        result.sdkSrc = src;
        break;
      }
    }
    const btn = doc.querySelector('button[data-alirada-widget]');
    if (btn) {
      result.widgetCode = btn.getAttribute('data-alirada-widget')?.trim() || '';
      result.previewToken = btn.getAttribute('data-gwp')?.trim() || '';
      const txt = btn.textContent?.trim();
      if (txt) result.buttonLabel = txt;
    }
  } catch {
    // ignore malformed snippet and use safe defaults
  }
  return result;
}

interface AliradaWidgetButtonProps {
  widgetType: 'platform_fee' | 'user_p2p' | 'game_log';
  labelOverride?: string;
  amountKaram?: number;
  targetUid?: string;
  targetUserId?: string;
  targetUserName?: string;
  itemId?: string;
  itemTitle?: string;
  className?: string;
  compact?: boolean;
  onFulfilled?: () => void;
}

export function AliradaWidgetButton({
  widgetType,
  labelOverride,
  amountKaram,
  targetUid,
  targetUserId,
  targetUserName,
  itemId,
  itemTitle,
  className = '',
  compact = false,
  onFulfilled,
}: AliradaWidgetButtonProps) {
  const { state, currentUser, setActiveSection, setBannerMessage, processAliradaTrigger } = useAkrmna();
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [manualTxId, setManualTxId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const rawCode =
    widgetType === 'platform_fee'
      ? state.adminConfig.aliradaWidgetPlatformFeeCode
      : widgetType === 'user_p2p'
        ? state.adminConfig.aliradaWidgetUserP2PCode
        : state.adminConfig.aliradaWidgetGameLogCode;

  const parsed = useMemo(
    () => parseAliradaWidgetHtml(rawCode, 'Quick Pay with Alirada'),
    [rawCode]
  );

  // Load Alirada C2P SDK script once securely
  useEffect(() => {
    if (!parsed.sdkSrc || !parsed.sdkSrc.startsWith('https://alirada.com/')) return;
    const existing = document.querySelector(`script[src="${parsed.sdkSrc}"]`);
    if (existing) return;
    const script = document.createElement('script');
    script.src = parsed.sdkSrc;
    script.async = true;
    document.head.appendChild(script);
  }, [parsed.sdkSrc]);

  const effectiveTargetUid =
    widgetType === 'platform_fee'
      ? state.adminConfig.aliradaPayAccount || 'UID-1'
      : targetUid || state.adminConfig.aliradaPayAccount || 'UID-1';

  const effectiveAmount =
    amountKaram ??
    (widgetType === 'platform_fee' ? state.adminConfig.subscriptionPriceKaram : 20);

  const serviceType =
    widgetType === 'game_log' ? 'service_log' : 'p2p_transfer';

  const handleOpenWidget = () => {
    if (!currentUser) {
      setBannerMessage('Please sign in with Google first to use Alirada Pay.');
      return;
    }
    if (!currentUser.aliradaUid || !currentUser.aliradaUid.trim()) {
      setBannerMessage(
        'Alirada UID required: sign in to Alirada and save your Universal Identification (UID) in your Profile first.'
      );
      setActiveSection('profile');
      return;
    }
    if (widgetType === 'user_p2p' && targetUserId && !effectiveTargetUid.trim()) {
      setBannerMessage(`${targetUserName || 'This user'} has not linked their Alirada UID yet.`);
      return;
    }

    // Attempt live Alirada SDK invocation if loaded in window
    try {
      if (window.AliradaPayWidget?.open && parsed.widgetCode && parsed.previewToken) {
        window.AliradaPayWidget.open({
          widgetCode: parsed.widgetCode,
          previewToken: parsed.previewToken,
          autoRedirect: false,
          onSuccess: (tx) => {
            window.postMessage(
              {
                type: 'ALIRADA_WIDGET_TRIGGER',
                payload: {
                  tx_id: String(tx?.tx_id || tx?.id || `TX-${Date.now()}`),
                  service_type: serviceType,
                  client_uid: currentUser.aliradaUid,
                  target_uid: effectiveTargetUid,
                  points: effectiveAmount,
                  trigger_mode: widgetType,
                  redirect_url: state.adminConfig.aliradaLink,
                  client_info: {
                    widgetCode: parsed.widgetCode,
                    targetUserId: targetUserId || null,
                    itemId: itemId || null,
                    itemTitle: itemTitle || null,
                  },
                },
              },
              window.location.origin
            );
          },
          onTrigger: (trg) => {
            window.postMessage(
              {
                type: 'ALIRADA_WIDGET_TRIGGER',
                payload: {
                  tx_id: String(trg?.tx_id || `TX-${Date.now()}`),
                  service_type: String(trg?.service_type || serviceType),
                  client_uid: String(trg?.client_uid || currentUser.aliradaUid),
                  target_uid: String(trg?.target_uid || effectiveTargetUid),
                  points: Number(trg?.points ?? effectiveAmount),
                  trigger_mode: String(trg?.trigger_mode || widgetType),
                  redirect_url: String(trg?.redirect_url || state.adminConfig.aliradaLink),
                  client_info: {
                    ...(typeof trg?.client_info === 'object' && trg?.client_info ? trg.client_info : {}),
                    widgetCode: parsed.widgetCode,
                    targetUserId: targetUserId || null,
                    itemId: itemId || null,
                    itemTitle: itemTitle || null,
                  },
                },
              },
              window.location.origin
            );
          },
        });
      }
    } catch {
      // Fallback confirmation drawer handles settlement cleanly when iframe/SDK blocks popup
    }

    setManualTxId(`ALR-${Date.now().toString(36).toUpperCase()}`);
    setConfirmModalOpen(true);
  };

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !currentUser.aliradaUid.trim()) return;
    setSubmitting(true);
    try {
      await processAliradaTrigger({
        tx_id: manualTxId.trim() || `ALR-${Date.now().toString(36).toUpperCase()}`,
        service_type: serviceType,
        client_uid: currentUser.aliradaUid.trim(),
        target_uid: effectiveTargetUid,
        points: effectiveAmount,
        trigger_mode: widgetType,
        redirect_url: state.adminConfig.aliradaLink,
        client_info: {
          widgetCode: parsed.widgetCode,
          paymentMethod: state.adminConfig.paymentMethod,
          targetUserId: targetUserId || null,
          targetUserName: targetUserName || null,
          itemId: itemId || null,
          itemTitle: itemTitle || null,
        },
      });
      setConfirmModalOpen(false);
      onFulfilled?.();
    } finally {
      setSubmitting(false);
    }
  };

  const aliradaPortalHref = safeHref(state.adminConfig.aliradaLink);

  return (
    <>
      <button
        type="button"
        data-alirada-widget={parsed.widgetCode || undefined}
        data-gwp={parsed.previewToken || undefined}
        onClick={handleOpenWidget}
        className={
          className ||
          `akrmna-gold-btn ${compact ? 'px-2.5 py-1 text-[11px]' : 'px-3.5 py-2 text-xs'} rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer`
        }
        title={`Widget: ${parsed.widgetCode || widgetType} · Method: ${state.adminConfig.paymentMethod}`}
      >
        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
        <span>{labelOverride || parsed.buttonLabel}</span>
      </button>

      {confirmModalOpen && currentUser && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="akrmna-gold-container w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 akrmna-gold-text-accent" />
                {state.adminConfig.paymentMethod}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="p-1 rounded hover:bg-[#b58d3d]/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="akrmna-gold-subcard p-3 rounded-xl space-y-1.5 font-mono-tabular">
              <p><strong>SDK Widget Code:</strong> {parsed.widgetCode || 'Custom Widget'}</p>
              <p><strong>Service Type:</strong> {serviceType}</p>
              <p><strong>Your Alirada UID:</strong> {currentUser.aliradaUid}</p>
              <p><strong>Target Alirada UID:</strong> {effectiveTargetUid}{targetUserName ? ` (${targetUserName})` : ''}</p>
              <p><strong>Amount / Points:</strong> {effectiveAmount} Karam</p>
              {itemTitle && <p><strong>Item / Service:</strong> {itemTitle}</p>}
            </div>

            {aliradaPortalHref && (
              <a
                href={aliradaPortalHref}
                target="_blank"
                rel="noopener noreferrer"
                className="akrmna-gold-secondary-btn w-full py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Alirada Portal to Complete & Confirm Delivery
              </a>
            )}

            <form onSubmit={handleConfirmSettlement} className="space-y-3">
              <div>
                <label className="font-semibold block mb-1 flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 akrmna-gold-text-accent" />
                  Alirada Transaction Reference (TX ID)
                </label>
                <input
                  value={manualTxId}
                  onChange={(e) => setManualTxId(e.target.value)}
                  required
                  placeholder="Enter Alirada TX ID from widget confirmation..."
                  className="w-full px-3 py-2 rounded-lg border font-mono-tabular"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white py-2 px-4 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Recording in Firestore...' : 'Trigger & Verify Payment'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmModalOpen(false)}
                  className="akrmna-gold-secondary-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
