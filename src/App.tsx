import Hero from "@/components/Hero";
import ScrollFilm from "@/components/ScrollFilm";
import LiquidImages from "@/components/LiquidImages";
import CourseShelf from "@/components/CourseShelf";

export default function App() {
  return (
    <main className="bg-background text-foreground">
      <Hero />
      <ScrollFilm />
      <LiquidImages />
      <CourseShelf />
    </main>
  );
}
