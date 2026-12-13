import { ArrowUpRight } from "lucide-react";
import { useShopLocale } from "@/lib/shop-locale";

const copy = {
  ru: {
    kicker: "НАШ ПОДХОД / BERK GAPY",
    title: "Дверь — часть архитектуры.",
    description: "Важна не только дверь. Важны пропорции, фактура, свет и ощущение пространства. Поэтому выбор начинается с деталей: модели, отделки, размера и комплектации.",
    first: "Чистые линии", second: "Продуманный выбор", third: "Ничего лишнего",
    action: "Найти свою дверь", label: "АРХИТЕКТУРА ПОВСЕДНЕВНОСТИ",
  },
  tk: {
    kicker: "BIZIŇ ÇEMELEŞMÄMIZ / BERK GAPY",
    title: "Gapy — binagärligiň bir bölegi.",
    description: "Diňe gapy däl, onuň ölçegi, dokumasy, ýagtylyk we giňişlik bilen sazlaşygy hem möhümdir. Şonuň üçin saýlaw modelden, bezegden, ölçegden we toplumdan başlanýar.",
    first: "Arassa çyzyklar", second: "Oýlanyşykly saýlaw", third: "Artykmaç zat ýok",
    action: "Öz gapyňyzy tapyň", label: "GÜNDELIK DURMUŞYŇ BINAGÄRLIGI",
  },
  en: {
    kicker: "OUR APPROACH / BERK GAPY",
    title: "A door is part of architecture.",
    description: "It is more than a door. Proportion, texture, light and the feeling of space matter. That is why each choice starts with details: design, finish, size and configuration.",
    first: "Clear lines", second: "Considered choices", third: "Nothing unnecessary",
    action: "Find your door", label: "ARCHITECTURE OF THE EVERYDAY",
  },
} as const;

export function BrandStory() {
  const { locale } = useShopLocale();
  const c = copy[locale];
  return (
    <section className="berk-story" id="berk-story" aria-labelledby="berk-story-title">
      <div className="shop-wrap berk-story-grid">
        <div className="berk-story-visual" aria-hidden="true">
          <div className="berk-story-portal">
            <div className="berk-story-inner-door"><span /></div>
          </div>
          <span className="berk-story-label">{c.label}</span>
        </div>
        <div className="berk-story-copy">
          <span className="berk-section-kicker">{c.kicker}</span>
          <h2 id="berk-story-title">{c.title}</h2>
          <p>{c.description}</p>
          <ul>
            {[c.first, c.second, c.third].map((x,i) => <li key={x}><span>0{i+1}</span>{x}</li>)}
          </ul>
          <a className="berk-inline-link" href="/doors">{c.action}<ArrowUpRight size={19} aria-hidden="true" /></a>
        </div>
      </div>
    </section>
  );
}
