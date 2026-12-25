import React from 'react';
import { BUSINESS_PHONE } from '../seoConfig';
import { buildJotraWhatsAppUrl, rpcJotraLogTenantInterest } from '../jotraSecurity';

const JOTRA_WHATSAPP_MESSAGE =
  'Hello Jotra Interior, I found you on your digital storefront and I would like to ask a question.';

const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.2-1.24-6.2-3.51-8.41ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.02-1.37l-.36-.21-3.7.97.99-3.61-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.83-9.94 9.83Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

interface DraggableFloatingButtonsProps {
  onOpenTenant?: () => void;
  onOpenAlly?: () => void;
  onOpenChat?: () => void;
  hideWhatsApp?: boolean;
  whatsappNumber?: string;
  referralCode?: string | null;
}

export default function DraggableFloatingButtons({
  hideWhatsApp = false,
  whatsappNumber = BUSINESS_PHONE,
  referralCode = null,
}: DraggableFloatingButtonsProps) {
  if (hideWhatsApp) return null;

  const href = buildJotraWhatsAppUrl(whatsappNumber, JOTRA_WHATSAPP_MESSAGE, referralCode);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="WhatsApp Jotra Interior"
      title="WhatsApp Jotra Interior"
      onClick={() => rpcJotraLogTenantInterest({ referralCode, action: 'whatsapp' })}
      className="fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full bg-[#6B0F1A] hover:bg-[#801420] active:scale-95 text-white border border-white/30 shadow-lg flex items-center justify-center transition-all"
    >
      <WhatsAppIcon className="w-6 h-6 text-white" />
    </a>
  );
}
