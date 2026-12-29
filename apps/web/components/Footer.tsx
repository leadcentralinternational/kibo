import Link from 'next/link';
import Image from 'next/image';
import { POPULAR_CITIES } from '@/lib/catalog';
import type { VehicleCategory } from '@/lib/rental-logic';
import FooterGisMapBackground from '@/components/FooterGisMapBackground';

const FOOTER_CATEGORIES: VehicleCategory[] = [
  'SUV',
  'Eléctricos',
  '4x4',
  'Sedán',
  'Aeropuerto',
];

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-[#0A1628] border-t border-[#1E3A5F] text-white">
      <FooterGisMapBackground />
      <div className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Brand column */}
          <div className="md:col-span-4">
            <Link href="/" aria-label="KIBO inicio" className="inline-block">
              <Image
                src="/brand/kibo-logo-dark.svg"
                alt="KIBO"
                width={180}
                height={44}
                referrerPolicy="no-referrer"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xs">
              Alquiler de carros entre particulares en Venezuela, directo con
              sus dueños.
            </p>
          </div>

          {/* Destinos */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Destinos
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {POPULAR_CITIES.map((city) => (
                <li key={city}>
                  <Link
                    href={`/explorar?ciudad=${encodeURIComponent(city)}`}
                    className="hover:text-[#05D69E] transition-colors"
                  >
                    {city}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categorías */}
          <div className="md:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Categorías
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              {FOOTER_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <Link
                    href={`/explorar?categoria=${encodeURIComponent(cat)}`}
                    className="hover:text-[#05D69E] transition-colors"
                  >
                    {cat}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Plataforma */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              KIBO
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>
                <Link
                  href="/como-funciona"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Cómo funciona y protección
                </Link>
              </li>
              <li>
                <Link
                  href="/anfitriones"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Calculadora para anfitriones (80%)
                </Link>
              </li>
              <li>
                <Link
                  href="/publicar"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Publica tu carro
                </Link>
              </li>
              <li>
                <Link
                  href="/mis-viajes"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Mis viajes y favoritos
                </Link>
              </li>
              <li>
                <Link
                  href="/ingresar"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Iniciar sesión / Registro
                </Link>
              </li>
              <li>
                <Link
                  href="/perfil"
                  className="hover:text-[#05D69E] transition-colors"
                >
                  Mi perfil y verificaciones
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1E3A5F]/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} KIBO. Todos los derechos reservados.</p>
          <p>Pagos protegidos · Tarjeta · Zelle · Binance Pay · Pago Móvil</p>
        </div>
      </div>
    </footer>
  );
}
