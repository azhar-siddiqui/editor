import { ModeToggle } from "./components/mode-toggle";
import { Button } from "./components/ui/button";

function App() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-24">
      <Button>Click</Button>
      <ModeToggle />
    </main>
  );
}

export default App;
