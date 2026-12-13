import { ArrowUpRight, ClipboardCheck, Phone, Ruler, Truck, Wrench } from "lucide-react";
import { useShopLocale } from "@/lib/shop-locale";
import { STORE } from "@/lib/store-config";

const copy = {
  ru: {
    eyebrow: "Сервис Berk Gapy", title: "От выбора до установки.",
    intro: "Вы выбираете модель. Мы уточняем параметры, наличие и условия выполнения заказа.",
    s1: "Выбор модели", d1: "Выберите модель и вариант в каталоге или попросите менеджера помочь.",
    s2: "Проверка размеров", d2: "Согласуем размеры, сторону открывания и необходимую комплектацию.",
    s3: "Подтверждение заказа", d3: "Менеджер уточнит окончательную стоимость, доставку и установку.",
    faq: "Частые вопросы",
    q1: "Можно ли заказать нестандартный размер?",
    a1: "Укажите желаемые размеры при обращении к менеджеру. Возможность изготовления подтвердим после проверки.",
    q2: "Включены ли ручки, коробка и наличники?",
    a2: "Комплектация различается в зависимости от модели. Перед оформлением уточните, что входит в цену.",
    q3: "Сколько стоит доставка и установка?",
    a3: "Стоимость зависит от адреса, модели и объёма работ. Менеджер сообщит условия до подтверждения.",
    q4: "Где посмотреть фотографии настоящей двери?",
    a4: "Пока на сайте есть иллюстрации. Фотографии реальных моделей добавим после их получения и проверки.",
    call: "Получить консультацию", catalog: "Перейти в каталог",
    fine: "Условия и сроки услуг согласуются индивидуально; информация на сайте не является подтверждённым предложением.",
  },
  tk: {
    eyebrow: "Berk Gapy hyzmatlary", title: "Saýlawdan gurnamaga çenli.",
    intro: "Modeli saýlaň. Ölçegleri, elýeterliligi we sargyt şertlerini bilelikde anyklaýarys.",
    s1: "Modeli saýlamak", d1: "Katalogdan modeli saýlaň ýa-da menejerden kömek soraň.",
    s2: "Ölçegleri barlamak", d2: "Ölçegleri, açylyş tarapyny we gerekli esbaplary anyklaýarys.",
    s3: "Sargydy tassyklamak", d3: "Menejer soňky bahany, eltip bermegi we gurnamagy anyklar.",
    faq: "Ýygy-ýygydan berilýän soraglar",
    q1: "Adaty däl ölçegli gapy sargyt edip bolýarmy?",
    a1: "Gerekli ölçegleri menejere aýdyň. Mümkinçiligi barlagdan soň tassyklaýarys.",
    q2: "Tutawaçlar, gapy gutusy we bezegler girýärmi?",
    a2: "Toplum modele baglylykda üýtgeýär. Bahanyň içine nämeleriň girýändigini anyklaň.",
    q3: "Eltip bermek we gurnamak näçe?",
    a3: "Bahasy salga, modele we işiň möçberine bagly. Şertleri menejer tassyklar.",
    q4: "Hakyky gapynyň suratlaryny nireden görüp bilerin?",
    a4: "Häzir saýtda görkezme şekilleri bar. Hakyky suratlar alnan we barlanan soň goşular.",
    call: "Maslahat almak", catalog: "Kataloga geç",
    fine: "Hyzmatlaryň şertleri we möhletleri aýratyn ylalaşylýar.",
  },
  en: {
    eyebrow: "Berk Gapy services", title: "From choice to installation.",
    intro: "Choose a model. We then confirm measurements, availability and order terms.",
    s1: "Choose a model", d1: "Browse available variants or ask our team to help you select.",
    s2: "Check measurements", d2: "Confirm sizes, opening direction and required accessories.",
    s3: "Confirm the order", d3: "Our team will confirm final pricing, delivery and installation details.",
    faq: "Frequently asked questions",
    q1: "Can I order a custom size?",
    a1: "Share the dimensions with the store. Availability of custom sizes requires confirmation.",
    q2: "Are handles, frames and trims included?",
    a2: "Included components depend on the model. Please confirm the package before ordering.",
    q3: "How much are delivery and installation?",
    a3: "Costs depend on location, model and scope of work. Terms are confirmed before purchase.",
    q4: "Where are the actual door photos?",
    a4: "Current images are illustrations. Photos of actual models will be added after verification.",
    call: "Speak to the store", catalog: "Browse catalog",
    fine: "Service prices and lead times are confirmed individually, not guaranteed by the website.",
  },
} as const;

export function BerkServices() {
  const { locale } = useShopLocale();
  const c = copy[locale];
  const steps = [
    { icon: ClipboardCheck, name: c.s1, description: c.d1 },
    { icon: Ruler, name: c.s2, description: c.d2 },
    { icon: Truck, name: c.s3, description: c.d3 },
  ];
  const faq = [[c.q1,c.a1],[c.q2,c.a2],[c.q3,c.a3],[c.q4,c.a4]];
  return (
    <section id="services" className="berk-services" aria-labelledby="berk-services-title">
      <div className="shop-wrap">
        <header className="berk-services-header">
          <span className="berk-section-kicker">{c.eyebrow}</span>
          <h2 id="berk-services-title">{c.title}</h2>
          <p>{c.intro}</p>
        </header>
        <div className="berk-services-steps">
          {steps.map(({icon: Icon, name, description},index) => (
            <article key={name} className="berk-service-step">
              <div className="berk-service-icon"><Icon size={25} strokeWidth={1.5} aria-hidden="true" /><small>0{index + 1}</small></div>
              <h3>{name}</h3><p>{description}</p>
            </article>
          ))}
        </div>
        <div className="berk-service-bottom">
          <div className="berk-services-faq">
            <h3>{c.faq}</h3>
            {faq.map(([question,answer]) => (
              <details key={question}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
          <aside className="berk-service-contact">
            <Wrench size={30} strokeWidth={1.3} aria-hidden="true" />
            <p>{c.intro}</p>
            <a className="berk-service-contact-phone" href={`tel:${STORE.phone?.replace(/[^+\d]/g,"")}`}><Phone size={18} aria-hidden="true" /> {STORE.phone}</a>
            <a className="berk-service-call" href={`tel:${STORE.phone?.replace(/[^+\d]/g,"")}`}>{c.call}<ArrowUpRight size={17} aria-hidden="true" /></a>
            <a className="berk-service-link" href="/doors">{c.catalog}</a>
          </aside>
        </div>
        <p className="berk-services-fine">{c.fine}</p>
      </div>
    </section>
  );
}
