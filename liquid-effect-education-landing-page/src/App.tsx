import { useEffect, useRef, useState } from "react";
import brainSrc from "./assets/brain.png";
import studentSrc from "./assets/student.png";
import { startScene } from "./liquid";

const ids = ["top", "how", "you"];
const names = ["The idea", "How it helps", "In your head"];

const steps = [
  ["Understand", "Every chapter on your syllabus, explained in plain language with pictures before formulas."],
  ["Remember", "Short review cards come back just before you would forget them."],
  ["Practise", "Exam-style questions show you what to fix while there is still time."],
];

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const brain = useRef<HTMLImageElement>(null);
  const student = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(0);

  useEffect(
    () =>
      startScene({
        canvas: canvas.current!,
        brain: brain.current!,
        student: student.current!,
        sections: ids.map((id) => document.getElementById(id)!),
        onSection: setActive,
      }),
    [],
  );

  return (
    <>
      <img ref={brain} src={brainSrc} alt="A human brain seen from the side" className="photo brain" />
      <canvas ref={canvas} className="liquid" aria-hidden="true" />

      <header className="fixed inset-x-0 top-0 z-20 flex items-center justify-between bg-linear-to-b from-[#f4f4f2] from-60% to-transparent px-[5vw] py-5">
        <button onClick={() => go("top")} className="serif text-2xl leading-none">
          Cortex <span className="italic">Board</span>
        </button>
        <nav className="flex gap-8 text-sm font-medium">
          {names.map((n, i) => (
            <button
              key={n}
              onClick={() => go(ids[i])}
              aria-current={active === i}
              className={`hidden border-b pb-1 transition-opacity sm:block ${active === i ? "border-current" : "border-transparent opacity-50 hover:opacity-100"}`}
            >
              {n}
            </button>
          ))}
          <span className="tabular-nums sm:hidden">0{active + 1} / 03</span>
        </nav>
      </header>

      <main>
        <section id="top" className="slide">
          <div className="copy copy-right">
            <h1 className="title">
              Study with your <em>whole</em> brain.
            </h1>
            <p className="lead">
              Cortex Board is your education board's study companion. It turns the syllabus into a clear path, so
              you always know what to learn next and why it matters.
            </p>
            <button onClick={() => go("how")} className="cta">
              See how it helps <span aria-hidden="true">↓</span>
            </button>
          </div>
        </section>

        <section id="how" className="slide">
          <div className="copy copy-left">
            <h2 className="title">
              Read it once. <em>Keep</em> it.
            </h2>
            <ol className="mt-[min(4svh,2rem)] border-t border-black/15">
              {steps.map(([name, text]) => (
                <li key={name} className="border-b border-black/15 py-[min(1.8svh,1rem)]">
                  <h3 className="serif text-2xl italic">{name}</h3>
                  <p className="step">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="you" className="slide overflow-hidden">
          <img ref={student} src={studentSrc} alt="A student studying on a laptop" className="photo student" />
          <div className="copy copy-you">
            <h2 className="title">
              Now it's <em>yours.</em>
            </h2>
            <p className="lead">
              A little every day adds up. Sit down, open your next lesson and walk into the exam knowing it's
              already in your head.
            </p>
            <button onClick={() => go("top")} className="cta">
              Back to the start <span aria-hidden="true">↑</span>
            </button>
          </div>
        </section>
      </main>
    </>
  );
}
