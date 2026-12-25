import {
  Wrench,
  Users,
  ShoppingBag,
  LayoutDashboard,
  Tag,
  Camera,
  Video,
  Receipt,
  Box,
  RefreshCw,
  MessageCircle,
  KeyRound,
} from 'lucide-react';

interface PortalTile {
  id: string;
  icon: typeof ShoppingBag;
  label: string;
  sub: string;
  restricted?: boolean;
  highlight?: boolean;
}

const GOODS_HUB_TILES: PortalTile[] = [
  { id: 'goods', icon: ShoppingBag, label: 'Catalog', sub: 'Inventory and categories' },
  { id: 'display', icon: LayoutDashboard, label: 'Display Floor', sub: 'Showroom overview' },
  { id: 'seasonal', icon: Tag, label: 'Deals', sub: 'Seasonal and promotional events' },
  { id: 'warehouse', icon: Box, label: 'Warehouse Goods', sub: 'Goods at another location' },
  { id: 'refurbished', icon: RefreshCw, label: 'Refurbished Goods', sub: 'Repaired goods with minor faults' },
  { id: 'photos', icon: Camera, label: 'Photo Gallery', sub: 'Visual assets' },
  { id: 'videos', icon: Video, label: 'Video Gallery', sub: 'Marketing & Demos' },
];

const SELF_SERVICE_TILES: PortalTile[] = [
  { id: 'receipts', icon: Receipt, label: 'Invoice', sub: 'Receipt Generator' },
  { id: 'repair', icon: Wrench, label: 'Complaint Tickets', sub: 'Repair and maintenance', highlight: true },
  { id: 'contact-staff', icon: MessageCircle, label: 'Contact Staff', sub: 'Choose a staff member to contact' },
];

export default function Portal({
  setView,
  isStaffLoggedIn,
  staffUser,
  onLoginClick,
  onLogoutClick,
}: {
  setView: (v: string) => void;
  isStaffLoggedIn: boolean;
  staffUser?: { name: string } | null;
  onLoginClick: () => void;
  onLogoutClick: () => void;
}) {
  const renderTile = (tile: PortalTile) => {
    const isLocked = Boolean(tile.restricted) && !isStaffLoggedIn;
    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => setView(tile.id)}
        className={`p-6 rounded-2xl bg-neutral-800 border transition-all flex flex-col items-center text-center gap-4 cursor-pointer hover:-translate-y-1 shadow-lg ${
          tile.highlight
            ? 'border-amber-500/40 hover:border-amber-500/80 shadow-amber-500/5'
            : 'border-neutral-700 hover:border-neutral-500'
        } ${isLocked ? 'opacity-60' : ''}`}
      >
        <div
          className={`p-4 rounded-full ${
            tile.highlight ? 'bg-amber-500/10' : 'bg-neutral-900'
          }`}
        >
          <tile.icon
            className={`w-8 h-8 ${
              tile.highlight ? 'text-amber-500' : 'text-neutral-400'
            }`}
          />
        </div>
        <div>
          <h3
            className={`font-bold flex items-center justify-center gap-2 ${
              tile.highlight ? 'text-amber-500' : 'text-neutral-100'
            }`}
          >
            {tile.label}
          </h3>
          <p className="text-xs text-neutral-400 mt-1">{tile.sub}</p>
          {isLocked && (
            <div className="text-[10px] text-red-500 font-bold mt-2 bg-red-500/10 inline-block px-2 py-0.5 rounded">
              🔒 Staff Only
            </div>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-10 pb-6">
      <div className="text-center pb-2">
        <div className="text-5xl text-sky-400 drop-shadow-[0_0_32px_rgba(56,189,248,0.5)] mb-4">
          🌀
        </div>
        <h2 className="text-amber-500 font-black text-2xl tracking-[4px]">
          JOTRA INTERIOR HUB
        </h2>
        {isStaffLoggedIn && staffUser && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-emerald-500 text-xs font-bold">
              ✅ Logged in as {staffUser.name}
            </p>
            <button
              type="button"
              onClick={onLogoutClick}
              className="px-6 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/30 rounded-full text-sm font-bold transition-colors"
            >
              🚪 Logout
            </button>
          </div>
        )}
      </div>

      {/* SECTION 1: GOODS HUB */}
      <section aria-labelledby="hub-section-goods" className="space-y-4">
        <h3
          id="hub-section-goods"
          className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-amber-400 border-b border-neutral-800 pb-2"
        >
          Goods Hub
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {GOODS_HUB_TILES.map(renderTile)}
        </div>
      </section>

      {/* SECTION 2: CUSTOMER SELF-SERVICE */}
      <section aria-labelledby="hub-section-self-service" className="space-y-4">
        <h3
          id="hub-section-self-service"
          className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-amber-400 border-b border-neutral-800 pb-2"
        >
          Customer Self-Service
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {SELF_SERVICE_TILES.map(renderTile)}
        </div>
      </section>

      {/* SECTION 3: STAFF ROOM */}
      <section aria-labelledby="hub-section-staff-room" className="space-y-4">
        <h3
          id="hub-section-staff-room"
          className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-amber-400 border-b border-neutral-800 pb-2"
        >
          Staff Room
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {renderTile({
            id: 'staff',
            icon: Users,
            label: 'Staff Room',
            sub: 'Staff-only: CSV, bulk add, edit',
            restricted: true,
          })}
          {!isStaffLoggedIn && (
            <button
              type="button"
              onClick={onLoginClick}
              className="p-6 rounded-2xl bg-neutral-800 border border-neutral-700 hover:border-amber-500/60 transition-all flex flex-col items-center text-center gap-4 cursor-pointer hover:-translate-y-1 shadow-lg"
            >
              <div className="p-4 rounded-full bg-neutral-900">
                <KeyRound className="w-8 h-8 text-amber-400" />
              </div>
              <div>
                <h3 className="font-bold text-neutral-100">Staff Access</h3>
                <p className="text-xs text-neutral-400 mt-1">
                  Sign in with your staff ID and PIN
                </p>
              </div>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
