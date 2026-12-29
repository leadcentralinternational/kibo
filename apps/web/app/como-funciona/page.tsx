import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import HowItWorksSection from '@/components/HowItWorksSection';
import FaqAccordion from '@/components/FaqAccordion';

export default function ComoFuncionaPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F1E36]">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="bg-white py-12 sm:py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="max-w-3xl">
              <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.1] font-bold tracking-tight text-[#0F1E36] text-balance">
                Cómo funciona KIBO
              </h1>
              <p className="mt-4 text-base sm:text-lg text-[#64748B] leading-relaxed">
                Un modelo directo entre propietarios verificados y conductores,
                con pagos custodiados, inspección fotográfica y reglas claras de
                principio a fin.
              </p>
            </div>
          </div>
        </section>

        <HowItWorksSection />

        {/* FAQs */}
        <section className="bg-[#F8FAFC] border-t border-[#E2E8F0] py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F1E36]">
                  Preguntas frecuentes
                </h2>
                <p className="mt-2 text-sm text-[#64748B] leading-relaxed">
                  Todo lo que necesitas saber sobre verificación, pagos y
                  devolución de garantía.
                </p>
                <div className="mt-6 flex flex-col sm:flex-row lg:flex-col gap-3">
                  <Link
                    href="/explorar"
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-[#00A2C4] text-[#0F1E36] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Explorar carros</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/publicar"
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-[#CBD5E1] text-[#0F1E36] text-sm font-medium hover:bg-[#F8FAFC] inline-flex items-center justify-center transition-colors"
                  >
                    Publica tu carro
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-8">
                <FaqAccordion />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
