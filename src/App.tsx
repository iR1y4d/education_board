import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import ScrollFilm from "@/components/ScrollFilm";
import LiquidImages from "@/components/LiquidImages";
import CourseShelf from "@/components/CourseShelf";

export default function App() {
  return (
    <main className="bg-background text-foreground">
      <Navbar />
      <div id="home" className="relative z-10 -mb-[100svh] h-[200svh]">
        <Hero />
      </div>
      <LiquidImages />
      {/* <ScrollFilm /> */}
      <div id="courses" className="relative z-40">
        <CourseShelf />
      </div>
    </main>
  );
}
