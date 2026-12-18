import RamisApp from "@/components/RamisApp";
import { RamisProvider } from "@/lib/store";

export default function Home() {
  return (
    <RamisProvider>
      <RamisApp />
    </RamisProvider>
  );
}
