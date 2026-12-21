import Experience from "@/components/Experience";
import Editions from "@/components/Editions";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export default function Page() {
  return (
    <>
      <a className="skip" href="#editions">Skip to the editions</a>
      <SiteHeader />
      <main>
        <Experience />
        <Editions />
      </main>
      <SiteFooter />
    </>
  );
}
