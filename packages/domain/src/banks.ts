export interface VenezuelanBank {
  code: string;
  name: string;
}

/**
 * Catálogo oficial de bancos venezolanos (códigos SUDEBAN) para
 * Cuenta Bancaria y Pago Móvil.
 */
export const VENEZUELAN_BANKS: readonly VenezuelanBank[] = [
  { code: '0134', name: 'Banesco' },
  { code: '0105', name: 'Mercantil' },
  { code: '0102', name: 'Banco de Venezuela' },
  { code: '0108', name: 'BBVA Provincial' },
  { code: '0172', name: 'Bancamiga' },
  { code: '0191', name: 'BNC (Banco Nacional de Crédito)' },
  { code: '0174', name: 'Banplus' },
  { code: '0151', name: 'BFC Banco Fondo Común' },
  { code: '0114', name: 'Bancaribe' },
  { code: '0115', name: 'Banco Exterior' },
  { code: '0163', name: 'Banco del Tesoro' },
  { code: '0175', name: 'Banco Bicentenario' },
  { code: '0138', name: 'Banco Plaza' },
  { code: '0128', name: 'Banco Caroní' },
  { code: '0171', name: 'Banco Activo' },
  { code: '0104', name: 'Venezolano de Crédito' },
  { code: '0156', name: '100% Banco' },
  { code: '0157', name: 'DelSur' },
  { code: '0137', name: 'Sofitasa' },
  { code: '0169', name: 'Mi Banco' },
  { code: '0168', name: 'Bancrecer' },
  { code: '0177', name: 'BANFANB' },
  { code: '0146', name: 'Bangente' },
] as const;
