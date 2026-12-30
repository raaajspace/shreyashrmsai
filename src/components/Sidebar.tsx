import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, X } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { NAV_ITEMS, findParentId, type NavItem } from '../config/navigation';

interface SidebarProps {
  activeViewId: string;
  expandedGroups: Record<string, boolean>;
  collapsed: boolean;
  mobileOpen: boolean;
  allowedViewIds?: Set<string>;
  onSelectView: (viewId: string) => void;
  onToggleGroup: (groupId: string) => void;
  onCloseMobile: () => void;
  onExpandDesktop: () => void;
}

interface SidebarContentProps {
  activeViewId: string;
  expandedGroups: Record<string, boolean>;
  collapsed: boolean;
  layoutScope: string;
  allowedViewIds?: Set<string>;
  onSelectView: (viewId: string) => void;
  onToggleGroup: (groupId: string) => void;
  onExpandDesktop: () => void;
}

function SidebarContent({
  activeViewId,
  expandedGroups,
  collapsed,
  layoutScope,
  allowedViewIds,
  onSelectView,
  onToggleGroup,
  onExpandDesktop,
}: SidebarContentProps) {
  const activeParentId = findParentId(activeViewId);

  const visibleItems: NavItem[] = allowedViewIds
    ? NAV_ITEMS.reduce<NavItem[]>((acc, item) => {
        if (item.children && item.children.length > 0) {
          const allowedChildren = item.children.filter((c) => allowedViewIds.has(c.id));
          if (allowedChildren.length > 0) {
            acc.push({ ...item, children: allowedChildren });
          }
        } else if (allowedViewIds.has(item.id)) {
          acc.push(item);
        }
        return acc;
      }, [])
    : NAV_ITEMS;

  const handleGroupClick = (item: NavItem) => {
    if (collapsed) {
      onExpandDesktop();
      if (!expandedGroups[item.id]) {
        onToggleGroup(item.id);
      }
      return;
    }
    onToggleGroup(item.id);
  };

  return (
    <nav
      aria-label="Main navigation"
      className={`flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden py-3 ${
        collapsed ? 'px-2.5' : 'px-3'
      }`}
    >
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const hasChildren = Boolean(item.children && item.children.length > 0);
        const isDirectActive = !hasChildren && activeViewId === item.id;
        const isParentOfActive = hasChildren && activeParentId === item.id;
        const isExpanded = Boolean(expandedGroups[item.id]) && !collapsed;

        return (
          <div key={item.id} className="flex flex-col">
            <button
              type="button"
              onClick={() => {
                if (hasChildren) {
                  handleGroupClick(item);
                } else {
                  onSelectView(item.id);
                }
              }}
              aria-expanded={hasChildren ? isExpanded : undefined}
              aria-current={isDirectActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`group relative flex h-10 w-full items-center rounded-full text-left text-[14px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0b57d0] ${
                collapsed ? 'justify-center px-0' : 'justify-between px-3.5'
              } ${
                isDirectActive
                  ? 'font-semibold text-[#001d35]'
                  : isParentOfActive && !isExpanded
                    ? 'font-semibold text-[#0b57d0]'
                    : 'font-medium text-[#444746] hover:bg-[#eaedf2] hover:text-[#1f1f1f]'
              }`}
            >
              {isDirectActive && (
                <motion.span
                  layoutId={`${layoutScope}-active-pill`}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="pointer-events-none absolute inset-0 rounded-full bg-[#c2e7ff]"
                />
              )}
              {isParentOfActive && !isExpanded && (
                <motion.span
                  layoutId={`${layoutScope}-active-pill`}
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="pointer-events-none absolute inset-0 rounded-full bg-[#e8f0fe]"
                />
              )}

              <span
                className={`relative z-10 flex min-w-0 items-center ${
                  collapsed ? 'justify-center' : 'gap-3'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors duration-150 ${
                    isDirectActive
                      ? 'text-[#001d35]'
                      : isParentOfActive
                        ? 'text-[#0b57d0]'
                        : 'text-[#444746] group-hover:text-[#1f1f1f]'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && (
                  <span className="truncate whitespace-nowrap">
                    {item.label}
                  </span>
                )}
              </span>

              {hasChildren && !collapsed && (
                <motion.span
                  initial={false}
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  className="relative z-10 ml-2 flex shrink-0 items-center text-[#5f6368]"
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </motion.span>
              )}
            </button>

            {hasChildren && (
              <AnimatePresence initial={false}>
                {isExpanded && item.children && (
                  <motion.div
                    key={`${item.id}-submenu`}
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{
                      height: { duration: 0.24, ease: [0.2, 0, 0, 1] },
                      opacity: { duration: 0.18, ease: [0.2, 0, 0, 1] },
                    }}
                    className="overflow-hidden"
                  >
                    <div className="ml-[22px] mt-1 flex flex-col gap-0.5 border-l border-[#dce2ea] pl-3 pb-1">
                      {item.children.map((sub) => {
                        const isSubActive = activeViewId === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => onSelectView(sub.id)}
                            aria-current={isSubActive ? 'page' : undefined}
                            className={`relative flex h-9 w-full items-center rounded-full px-3 text-left text-[13.5px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0b57d0] ${
                              isSubActive
                                ? 'font-semibold text-[#001d35]'
                                : 'font-normal text-[#444746] hover:bg-[#eaedf2] hover:text-[#1f1f1f]'
                            }`}
                          >
                            {isSubActive && (
                              <motion.span
                                layoutId={`${layoutScope}-active-pill`}
                                transition={{
                                  type: 'spring',
                                  stiffness: 460,
                                  damping: 36,
                                }}
                                className="pointer-events-none absolute inset-0 rounded-full bg-[#c2e7ff]"
                              />
                            )}
                            <span className="relative z-10 truncate whitespace-nowrap">
                              {sub.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function Sidebar({
  activeViewId,
  expandedGroups,
  collapsed,
  mobileOpen,
  allowedViewIds,
  onSelectView,
  onToggleGroup,
  onCloseMobile,
  onExpandDesktop,
}: SidebarProps) {
  return (
    <>
      {/* Desktop collapsible sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 72 : 264 }}
        transition={{ duration: 0.26, ease: [0.2, 0, 0, 1] }}
        className="sticky top-16 hidden h-[calc(100vh-4rem)] shrink-0 flex-col border-r border-[#e8ecf1] bg-[#f8fafd] lg:flex"
      >
        <SidebarContent
          activeViewId={activeViewId}
          expandedGroups={expandedGroups}
          collapsed={collapsed}
          layoutScope="desktop"
          allowedViewIds={allowedViewIds}
          onSelectView={onSelectView}
          onToggleGroup={onToggleGroup}
          onExpandDesktop={onExpandDesktop}
        />
      </motion.aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#1f1f1f]/25 backdrop-blur-[1px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
              className="relative z-10 flex h-full w-[280px] max-w-[85vw] flex-col bg-[#f8fafd] shadow-[0_12px_36px_rgba(31,31,31,0.16)]"
            >
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#e8ecf1] px-4">
                <div className="flex items-center gap-3">
                  <BrandMark variant="group" size={40} />
                </div>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  aria-label="Close navigation menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-[#444746] transition-colors duration-150 hover:bg-[#eaedf2] hover:text-[#1f1f1f] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0b57d0]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <SidebarContent
                activeViewId={activeViewId}
                expandedGroups={expandedGroups}
                collapsed={false}
                layoutScope="mobile"
                allowedViewIds={allowedViewIds}
                onSelectView={(viewId) => {
                  onSelectView(viewId);
                  onCloseMobile();
                }}
                onToggleGroup={onToggleGroup}
                onExpandDesktop={onExpandDesktop}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
