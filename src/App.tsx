import { TitleBar } from "@/components/title-bar/title-bar";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";

function App() {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
      <TitleBar />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 overflow-auto p-8">
        <Button>Click</Button>
        <ModeToggle />
      </main>
    </div>
  );
}

export default App;
