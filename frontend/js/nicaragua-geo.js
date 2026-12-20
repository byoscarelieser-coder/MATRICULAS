// Catálogo oficial de los 17 departamentos / regiones autónomas
// y los 153 municipios de la República de Nicaragua.

export const NICARAGUA_DEPARTMENTS_MUNICIPALITIES = {
  BOACO: [
    'Boaco',
    'Camoapa',
    'San José de los Remates',
    'San Lorenzo',
    'Santa Lucía',
    'Teustepe',
  ],
  CARAZO: [
    'Diriamba',
    'Dolores',
    'El Rosario',
    'Jinotepe',
    'La Conquista',
    'La Paz de Carazo',
    'San Marcos',
    'Santa Teresa',
  ],
  CHINANDEGA: [
    'Chichigalpa',
    'Chinandega',
    'Cinco Pinos',
    'Corinto',
    'El Realejo',
    'El Viejo',
    'Posoltega',
    'Puerto Morazán',
    'San Francisco del Norte',
    'San Pedro del Norte',
    'Santo Tomás del Norte',
    'Somotillo',
    'Villanueva',
  ],
  CHONTALES: [
    'Acoyapa',
    'Comalapa',
    'El Coral',
    'Juigalpa',
    'La Libertad',
    'San Francisco de Cuapa',
    'San Pedro de Lóvago',
    'Santo Domingo',
    'Santo Tomás',
    'Villa Sandino',
  ],
  ESTELÍ: [
    'Condega',
    'Estelí',
    'La Trinidad',
    'Pueblo Nuevo',
    'San Juan de Limay',
    'San Nicolás',
  ],
  GRANADA: [
    'Diriá',
    'Diriomo',
    'Granada',
    'Nandaime',
  ],
  JINOTEGA: [
    'El Cuá',
    'Jinotega',
    'La Concordia',
    'San José de Bocay',
    'San Rafael del Norte',
    'San Sebastián de Yalí',
    'Santa María de Pantasma',
    'Wiwilí de Jinotega',
  ],
  LEÓN: [
    'Achuapa',
    'El Jicaral',
    'El Sauce',
    'La Paz Centro',
    'Larreynaga / Malpaisillo',
    'León',
    'Nagarote',
    'Quezalguaque',
    'Santa Rosa del Peñón',
    'Telica',
  ],
  MADRIZ: [
    'Las Sabanas',
    'Palacagüina',
    'San José de Cusmapa',
    'San Juan de Río Coco',
    'San Lucas',
    'Somoto',
    'Telpaneca',
    'Totogalpa',
    'Yalagüina',
  ],
  MANAGUA: [
    'Ciudad Sandino',
    'El Crucero',
    'Managua',
    'Mateare',
    'San Francisco Libre',
    'San Rafael del Sur',
    'Ticuantepe',
    'Tipitapa',
    'Villa El Carmen',
  ],
  MASAYA: [
    'Catarina',
    'La Concepción',
    'Masatepe',
    'Masaya',
    'Nandasmo',
    'Nindirí',
    'Niquinohomo',
    'San Juan de Oriente',
    'Tisma',
  ],
  MATAGALPA: [
    'Ciudad Darío',
    'El Tuma - La Dalia',
    'Esquipulas',
    'Matagalpa',
    'Matiguás',
    'Muy Muy',
    'Rancho Grande',
    'Río Blanco',
    'San Dionisio',
    'San Isidro',
    'San Ramón',
    'Sébaco',
    'Terrabona',
  ],
  'NUEVA SEGOVIA': [
    'Ciudad Antigua',
    'Dipilto',
    'El Jícaro',
    'Jalapa',
    'Macuelizo',
    'Mozonte',
    'Murra',
    'Ocotal',
    'Quilalí',
    'San Fernando',
    'Santa María',
    'Wiwilí de Nueva Segovia',
  ],
  'RÍO SAN JUAN': [
    'El Almendro',
    'El Castillo',
    'Morrito',
    'San Carlos',
    'San Juan de Nicaragua',
    'San Miguelito',
  ],
  RIVAS: [
    'Altagracia',
    'Belén',
    'Buenos Aires',
    'Cárdenas',
    'Moyogalpa',
    'Potosí',
    'Rivas',
    'San Jorge',
    'San Juan del Sur',
    'Tola',
  ],
  RACCN: [
    'Bilwi / Puerto Cabezas',
    'Bonanza',
    'Mulukukú',
    'Prinzapolka',
    'Rosita',
    'Siuna',
    'Waslala',
    'Waspam',
  ],
  RACCS: [
    'Bluefields',
    'Corn Island',
    'Desembocadura de Río Grande',
    'El Ayote',
    'El Rama',
    'El Tortuguero',
    'Kukra Hill',
    'La Cruz de Río Grande',
    'Laguna de Perlas',
    'Muelle de los Bueyes',
    'Nueva Guinea',
    'Paiwas',
  ],
};

export const NICARAGUA_DEPARTMENTS = Object.keys(NICARAGUA_DEPARTMENTS_MUNICIPALITIES);

export const ALL_NICARAGUA_MUNICIPALITIES = Object.values(NICARAGUA_DEPARTMENTS_MUNICIPALITIES)
  .flat()
  .sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));

export function normalizeGeoText(text) {
  return String(text || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

const DEPT_BY_NORMALIZED = new Map(
  NICARAGUA_DEPARTMENTS.map(dept => [normalizeGeoText(dept), dept])
);

const DEPT_BY_MUNICIPALITY = new Map();
for (const [dept, municipalities] of Object.entries(NICARAGUA_DEPARTMENTS_MUNICIPALITIES)) {
  for (const mun of municipalities) {
    const norm = normalizeGeoText(mun);
    if (!DEPT_BY_MUNICIPALITY.has(norm)) {
      DEPT_BY_MUNICIPALITY.set(norm, dept);
    }
  }
}

export function resolveDepartmentKey(rawDepartment) {
  const norm = normalizeGeoText(rawDepartment);
  if (!norm) return null;
  if (DEPT_BY_NORMALIZED.has(norm)) return DEPT_BY_NORMALIZED.get(norm);
  if (norm.includes('CARIBE NORTE') || norm === 'RAAN') return 'RACCN';
  if (norm.includes('CARIBE SUR') || norm === 'RAAS') return 'RACCS';
  return null;
}

export function getMunicipalitiesForDepartment(rawDepartment) {
  const key = resolveDepartmentKey(rawDepartment);
  if (!key) return ALL_NICARAGUA_MUNICIPALITIES;
  return NICARAGUA_DEPARTMENTS_MUNICIPALITIES[key] || ALL_NICARAGUA_MUNICIPALITIES;
}

export function findDepartmentByMunicipality(rawMunicipality) {
  const norm = normalizeGeoText(rawMunicipality);
  if (!norm) return null;
  return DEPT_BY_MUNICIPALITY.get(norm) || null;
}
