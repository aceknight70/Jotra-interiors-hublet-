import { useEffect, useState } from 'react';
import { MessageCircle, Phone, Users } from 'lucide-react';
import { getStaff } from '../store';
import { StaffMember } from '../types';
import { BUSINESS_NAME, BUSINESS_PHONE, BUSINESS_PHONE_DISPLAY } from '../seoConfig';
import { buildJotraWhatsAppUrl } from '../jotraSecurity';

export default function ContactStaff({
  whatsappNumber,
  referralCode,
}: {
  whatsappNumber: string;
  referralCode?: string | null;
}) {
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);

  useEffect(() => {
    setStaffMembers(getStaff().filter((m) => m.status === 'active'));
  }, []);

  const displayPhone = whatsappNumber || BUSINESS_PHONE_DISPLAY;
  const telHref = `tel:${(whatsappNumber || BUSINESS_PHONE).replace(/[^+0-9]/g, '')}`;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <Users className="w-8 h-8 text-amber-500" />
        <div>
          <h2 className="text-2xl font-black text-amber-500 tracking-tight">Contact Staff</h2>
          <p className="text-sm text-neutral-400">Choose a staff member to contact</p>
        </div>
      </div>

      {staffMembers.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {staffMembers.map((member) => (
            <div
              key={member.id}
              className="bg-neutral-800 border border-neutral-700 rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <h3 className="font-bold text-neutral-100 text-lg">{member.name}</h3>
                <p className="text-xs text-neutral-400 uppercase tracking-wider mt-0.5">
                  {member.role}
                </p>
              </div>
              <a
                href={buildJotraWhatsAppUrl(
                  whatsappNumber,
                  `Hello ${BUSINESS_NAME}, I would like to speak with ${member.name}.`,
                  referralCode
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-xs transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Message {member.name} on WhatsApp
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-neutral-800/70 border border-neutral-700 rounded-3xl p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-neutral-900 flex items-center justify-center mx-auto">
            <Users className="w-7 h-7 text-amber-400" />
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h3 className="text-lg font-bold text-neutral-100">
              Individual staff directory not set up yet
            </h3>
            <p className="text-sm text-neutral-400">
              No individual staff contact list is published in the database right now. Reach the {BUSINESS_NAME} team directly using the official line below.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <a
              href={buildJotraWhatsAppUrl(
                whatsappNumber,
                `Hello ${BUSINESS_NAME}, I would like to speak with a staff member.`,
                referralCode
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-black text-xs tracking-wider transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp {BUSINESS_NAME}
            </a>
            <a
              href={telHref}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-6 rounded-xl bg-neutral-700 hover:bg-neutral-600 text-white font-black text-xs tracking-wider transition-colors"
            >
              <Phone className="w-4 h-4" />
              Call {displayPhone}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
