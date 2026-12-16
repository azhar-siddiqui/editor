import { NAV_GROUPS } from "@/components/navigation";
import { useNavigation } from "@/hooks/use-navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

/** Horizontal navigation for the "Top nav" layout. Same items as the sidebar. */
export function TopNav() {
  const { page, navigate } = useNavigation();

  return (
    <nav
      aria-label="Main"
      // Hidden-scrollbar horizontal strip for narrow windows, not a scroll region.
      // oxlint-disable-next-line design/no-native-scroll
      className="no-scrollbar flex h-11 shrink-0 items-center gap-1 overflow-x-auto border-b border-sidebar-border bg-sidebar px-3"
    >
      {NAV_GROUPS.map((group, i) => (
        <div key={group.label} className="flex items-center gap-1">
          {i > 0 && (
            <Separator
              orientation="vertical"
              className="mx-1 data-vertical:h-4 data-vertical:self-center"
            />
          )}
          {group.items.map((item) => (
            <Button
              key={item.title}
              variant={item.id === page ? "secondary" : "ghost"}
              size="sm"
              aria-current={item.id === page ? "page" : undefined}
              onClick={() => navigate(item.id)}
              className={
                item.id === page
                  ? "bg-sidebar-accent text-sidebar-accent-foreground *:[svg]:text-sidebar-primary"
                  : "text-muted-foreground"
              }
            >
              <item.icon data-icon="inline-start" />
              {item.title}
              {item.badge && (
                <Badge variant="secondary" className="h-4 min-w-4 px-1 tabular-nums">
                  {item.badge}
                </Badge>
              )}
            </Button>
          ))}
        </div>
      ))}
    </nav>
  );
}
