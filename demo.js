window.DEMO={
 "r1": {
  "es_puente": true,
  "ubicacion": {
   "texto": "Las Rozas de Madrid, sobre la autovía A-6 (km 20), en la entrada al municipio",
   "metodo": "pistas de la imagen (autovía, ITV bajo el puente) y fuentes",
   "confianza": "alta"
  },
  "pregunta_ubicacion": null,
  "identificacion": {
   "identificada": true,
   "nombre": "Puente Puerta de Las Rozas",
   "rasgos_coincidentes": [
    "pilono de dos patas blancas inclinadas con remate rojo",
    "un solo plano de 9 pares de tirantes rojos",
    "cruce sobre la A-6"
   ],
   "confianza": "alta"
  },
  "datos_fuente": [
   {
    "dato": "Luz",
    "valor": "102 m, un solo vano (unos 84 m de cruce estricto)",
    "fuente": 1
   },
   {
    "dato": "Pilono",
    "valor": "unos 45 m sobre el terreno, 39 m sobre el tablero; dos cartabones de acero inclinados",
    "fuente": 2
   },
   {
    "dato": "Tirantes",
    "valor": "un plano central de 9 pares en semiabanico; sujetan el tablero cada 9 m",
    "fuente": 3
   },
   {
    "dato": "Tablero",
    "valor": "mixto: cajón de acero de 8,30 m de ancho y losa de hormigón de 22 cm de espesor; canto total 1,78 m y ancho total del tablero 22 m",
    "fuente": 3
   },
   {
    "dato": "Esviaje",
    "valor": "unos 20°",
    "fuente": 1
   },
   {
    "dato": "Retenida",
    "valor": "tirantes traseros rígidos anclados a un estribo contrapeso semienterrado",
    "fuente": 1
   }
  ],
  "historia": [
   {
    "texto": "El Ayuntamiento de Las Rozas convocó un concurso de ideas en 2005 para crear una nueva entrada al municipio; lo ganó Arenas & Asociados (Juan José Arenas), con la ingeniería Idom.",
    "fuente": 1
   },
   {
    "texto": "El proyecto se terminó en junio de 2005, las obras empezaron a principios de 2006 y el puente se abrió al tráfico en el verano de 2007. Lo construyó Ferrovial-Agroman.",
    "fuente": 1
   },
   {
    "texto": "Se estudió un puente arco, pero se descartó: con unos 13 m de altura no encajaba bien con el esviaje y las rasantes, y destacaba poco.",
    "fuente": 1
   },
   {
    "texto": "El tablero se montó por tramos con grúas sobre torres provisionales, que se retiraron al tesar los tirantes, sin cortar la autovía.",
    "fuente": 3
   },
   {
    "texto": "Sigue la idea del puente de la Hispanidad de Valladolid, pero con el pórtico del pilono en acero en vez de hormigón.",
    "fuente": 2
   }
  ],
  "fuentes": [
   {
    "n": 1,
    "titulo": "Revista de Obras Públicas, mayo 2008: Puente atirantado Puerta de las Rozas sobre la A-6",
    "url": "https://quickclick.es/rop/pdf/publico/2008/2008_mayo_3488_01.pdf"
   },
   {
    "n": 2,
    "titulo": "Arenas & Asociados: Las Rozas Gate Bridge",
    "url": "https://arenasing.com/node/75"
   },
   {
    "n": 3,
    "titulo": "Ferrovial: Suspension Bridge on the A-6 in Las Rozas",
    "url": "https://www.ferrovial.com/en/?p=115311"
   },
   {
    "n": 4,
    "titulo": "Structurae: Las Rozas Overpass (A6)",
    "url": "https://structurae.net/structures/las-rozas-overpass-a6"
   }
  ]
 },
 "r2": {
  "clase": "puente",
  "cimentacion": {
   "tipo": "Un gran cimiento de hormigón bajo el pilono y un bloque de contrapeso semienterrado para la retenida.",
   "etiqueta": "Estimado",
   "por_que": "El estribo contrapeso está publicado [Fuente 1]. El cimiento del pilono no: con una carga así solo caben una zapata enorme o un grupo de pilotes con encepado [Estimado].",
   "terreno": {
    "texto": "En esta zona al noroeste de Madrid son habituales las arenas con algo de arcilla que vienen de la sierra, firmes en cuanto se baja un poco [Estimado].",
    "clase": "arena_densa"
   },
   "apoyos": [
    {"nudo": "P0", "nombre": "Pilono", "tipo": "Zapata muy grande o pilotes con encepado"},
    {"nudo": "K", "nombre": "Retenida", "tipo": "Estribo contrapeso"},
    {"nudo": "D10", "nombre": "Estribo del otro lado", "tipo": "Zapata corrida bajo el estribo"}
   ],
   "que_comprobar": "El asiento del pilono, porque si baja se aflojan los tirantes y cambia la forma del tablero, y que el peso del contrapeso supere con margen la tracción de la retenida [Estimado]."
  },
  "parte_a": "Es la puerta de entrada a Las Rozas: un puente que cruza la A-6 con un solo vano de unos 100 metros, sin pilares en medio de la autovía. La carretera del puente cuelga de nueve parejas de cables rojos que suben hasta una gran torre blanca inclinada hacia atrás. La torre tira de los cables como una caña de pescar, y para que no se vuelque hacia la autovía está atada por detrás a un enorme bloque de hormigón enterrado. La punta roja de la torre es la pieza que recoge todos los cables. Se inauguró en 2007 y se montó sin cortar el tráfico de la autovía. [Fuente 1]",
  "nombre_corto": "Puente atirantado sobre la A-6",
  "tipologia": "Puente atirantado asimétrico de un solo pilono y un plano central de tirantes",
  "elementos": [
   {
    "nombre": "Pilono (dos cartabones)",
    "color": "blanco",
    "donde": "Las dos grandes patas inclinadas de la izquierda",
    "esfuerzo": "Compresión con flexión"
   },
   {
    "nombre": "Cabeza del pilono (triángulo de anclaje)",
    "color": "rojo, pieza gruesa",
    "donde": "Arriba del todo, donde nacen los cables",
    "esfuerzo": "Reparte las tracciones de los tirantes; esfuerzos locales muy concentrados"
   },
   {
    "nombre": "Tirantes",
    "color": "rojo, cables finos",
    "donde": "Bajan en abanico hasta el eje del tablero",
    "esfuerzo": "Tracción"
   },
   {
    "nombre": "Retenidas",
    "color": "blanco",
    "donde": "Detrás del pilono, hacia el estribo de la izquierda",
    "esfuerzo": "Tracción (equilibran el pilono)"
   },
   {
    "nombre": "Tablero",
    "color": "gris claro",
    "donde": "La franja horizontal con barandilla",
    "esfuerzo": "Flexión entre anclajes y compresión axil (la empujan los tirantes)"
   },
   {
    "nombre": "Estribo contrapeso",
    "color": "gris, hormigón",
    "donde": "Bajo el pilono, a la izquierda",
    "esfuerzo": "Aporta peso para anclar las retenidas"
   }
  ],
  "camino_carga": "El tráfico y el peso propio cargan el tablero (flexión entre anclajes, cada 9 m [Fuente 3]). Cada tirante recoge la carga de su tramo y la sube a la cabeza del pilono a tracción. Como los tirantes van inclinados, además de sostener empujan el tablero horizontalmente hacia el pilono: el tablero acaba comprimido, con el máximo junto al pilono. En la cabeza, la resultante de los tirantes tira del pilono hacia la autovía; la retenida la equilibra tirando hacia atrás y la lleva al estribo contrapeso [Fuente 1]. El pilono baja la suma de ambas a la cimentación trabajando a compresión.",
  "zonas_criticas": [
   {
    "zona": "Retenidas y su anclaje en el estribo",
    "porque": "Recogen la componente horizontal de todos los tirantes a la vez: es la barra más traccionada del modelo (unos 40 MN).",
    "modo_fallo": "Rotura por tracción y fatiga del anclaje"
   },
   {
    "zona": "Pilono, sobre todo en la base",
    "porque": "Recibe la compresión de tirantes y retenidas juntos (unos 60 MN), y es esbelto.",
    "modo_fallo": "Pandeo y plastificación local"
   },
   {
    "zona": "Tablero junto al pilono",
    "porque": "Ahí se acumula la compresión que meten todos los tirantes y hay un momento negativo por el empotramiento.",
    "modo_fallo": "Abolladura de las chapas del cajón y fisuración de la losa"
   }
  ],
  "deformada": "Con el tráfico, el centro del vano baja y los tirantes se estiran; la cabeza del pilono se mueve ligeramente hacia la autovía hasta que la retenida la frena. La flecha máxima está hacia el 60 % del vano, lejos del pilono. Al construirlo, los tirantes se tesan (se tira de ellos con gatos) hasta que el tablero queda recto con su propio peso. Lo que baja después, con el tráfico de hora punta, son unos 50 mm en el modelo: 1/2000 de la luz [Estimado].",
  "medidas": [
   {
    "dato": "Luz",
    "valor": "102 m",
    "etiqueta": "Fuente 1"
   },
   {
    "dato": "Altura del pilono",
    "valor": "45 m (39 m sobre el tablero)",
    "etiqueta": "Fuente 2"
   },
   {
    "dato": "Canto del tablero",
    "valor": "1,78 m (luz/canto ≈ 57)",
    "etiqueta": "Fuente 2"
   },
   {
    "dato": "Ancho",
    "valor": "22 m",
    "etiqueta": "Fuente 2"
   },
   {
    "dato": "Esviaje",
    "valor": "unos 20°",
    "etiqueta": "Fuente 1"
   },
   {
    "dato": "Separación de anclajes",
    "valor": "9 m",
    "etiqueta": "Fuente 3"
   },
   {
    "dato": "Carga del modelo",
    "valor": "245 kN/m (peso propio ≈ 175 + cargas muertas ≈ 40 + tráfico ≈ 30)",
    "etiqueta": "Estimado"
   }
  ],
  "porque_asi": "Había que salvar la A-6 y sus vías de servicio sin apoyos intermedios ni cortes de tráfico, con un esviaje de unos 20° [Fuente 1]. Un atirantado de un solo pilono deja el tablero libre por debajo y permite montarlo por tramos [Fuente 3]. El Ayuntamiento quería además una puerta de entrada reconocible; el arco se descartó porque con la altura posible no encajaba con el esviaje y destacaba poco [Fuente 1]. Inclinar el pilono hacia atrás ayuda a equilibrar el tirón de los tirantes con su propio peso, y el resto lo recoge la retenida.",
  "estructural_estetico": "Estructural: pilono, cabeza de anclaje, tirantes, retenidas, tablero y estribo contrapeso. Estético: los colores (rojo de la cabeza y de las vainas de los tirantes, blanco del pilono) y la forma escultórica de los cartabones; la inclinación del pilono es a la vez estética y estructural.",
  "dudas": "La foto no muestra la sección interior del tablero ni la cimentación. El modelo 2D no incluye el esviaje, la torsión ni el viento. La torsión se estima aparte, con un cálculo simplificado. La tensión que se dio de verdad a cada tirante no está publicada: la web calcula la que deja el tablero recto con las cargas permanentes.",
  "confianza": "alta",
  "modelo": {
   "plano": "alzado longitudinal",
   "unidades": {
    "longitud": "m",
    "fuerza": "kN"
   },
   "nudos": [
    {
     "id": "P0",
     "x": 0,
     "y": 0
    },
    {
     "id": "T",
     "x": -12,
     "y": 39
    },
    {
     "id": "K",
     "x": -30,
     "y": 0
    },
    {
     "id": "D1",
     "x": 18,
     "y": 0
    },
    {
     "id": "D2",
     "x": 27,
     "y": 0
    },
    {
     "id": "D3",
     "x": 36,
     "y": 0
    },
    {
     "id": "D4",
     "x": 45,
     "y": 0
    },
    {
     "id": "D5",
     "x": 54,
     "y": 0
    },
    {
     "id": "D6",
     "x": 63,
     "y": 0
    },
    {
     "id": "D7",
     "x": 72,
     "y": 0
    },
    {
     "id": "D8",
     "x": 81,
     "y": 0
    },
    {
     "id": "D9",
     "x": 90,
     "y": 0
    },
    {
     "id": "D10",
     "x": 102,
     "y": 0
    }
   ],
   "barras": [
    {
     "id": "Tb1",
     "de": "P0",
     "a": "D1",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb2",
     "de": "D1",
     "a": "D2",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb3",
     "de": "D2",
     "a": "D3",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb4",
     "de": "D3",
     "a": "D4",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb5",
     "de": "D4",
     "a": "D5",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb6",
     "de": "D5",
     "a": "D6",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb7",
     "de": "D6",
     "a": "D7",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb8",
     "de": "D7",
     "a": "D8",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb9",
     "de": "D8",
     "a": "D9",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Tb10",
     "de": "D9",
     "a": "D10",
     "tipo": "viga",
     "elemento": "tablero",
     "material": "mixto",
     "EA_kN": 220000000,
     "EI_kNm2": 65000000
    },
    {
     "id": "Py",
     "de": "P0",
     "a": "T",
     "tipo": "puntal",
     "elemento": "pilono",
     "material": "acero",
     "EA_kN": 174000000,
     "EI_kNm2": 340000000
    },
    {
     "id": "Ti1",
     "de": "T",
     "a": "D1",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti2",
     "de": "T",
     "a": "D2",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti3",
     "de": "T",
     "a": "D3",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti4",
     "de": "T",
     "a": "D4",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti5",
     "de": "T",
     "a": "D5",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti6",
     "de": "T",
     "a": "D6",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti7",
     "de": "T",
     "a": "D7",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti8",
     "de": "T",
     "a": "D8",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Ti9",
     "de": "T",
     "a": "D9",
     "tipo": "cable",
     "elemento": "tirante",
     "material": "cable",
     "EA_kN": 2500000
    },
    {
     "id": "Re",
     "de": "T",
     "a": "K",
     "tipo": "cable",
     "elemento": "retenida",
     "material": "acero",
     "EA_kN": 44000000,
     "tesado": true
    }
   ],
   "apoyos": [
    {
     "nudo": "P0",
     "tipo": "empotrado"
    },
    {
     "nudo": "D10",
     "tipo": "deslizante"
    },
    {
     "nudo": "K",
     "tipo": "articulado"
    }
   ],
   "cargas": [
    {
     "barras": [
      "Tb1",
      "Tb2",
      "Tb3",
      "Tb4",
      "Tb5",
      "Tb6",
      "Tb7",
      "Tb8",
      "Tb9",
      "Tb10"
     ],
     "q_kN_m": -215,
     "tipo": "permanente",
     "origen": "peso propio ≈ 175 + cargas muertas ≈ 40, estimado"
    },
    {
     "barras": [
      "Tb1",
      "Tb2",
      "Tb3",
      "Tb4",
      "Tb5",
      "Tb6",
      "Tb7",
      "Tb8",
      "Tb9",
      "Tb10"
     ],
     "q_kN_m": -30,
     "tipo": "variable",
     "origen": "tráfico de hora punta, estimado"
    }
   ],
   "esfuerzo_esperado": [
    {
     "barra": "Ti5",
     "tipo": "traccion"
    },
    {
     "barra": "Re",
     "tipo": "traccion"
    },
    {
     "barra": "Py",
     "tipo": "compresion"
    },
    {
     "barra": "Tb5",
     "tipo": "flexion"
    }
   ],
   "zonas_criticas": [
    {
     "barras": [
      "Re"
     ],
     "motivo": "La retenida equilibra el tirón de todos los tirantes"
    },
    {
     "barras": [
      "Py"
     ],
     "motivo": "Pilono comprimido y flectado"
    },
    {
     "barras": [
      "Tb1"
     ],
     "motivo": "Unión del tablero con el pilono"
    }
   ],
   "confianza": "media"
  },
  "situacion_carga": "Hora punta de un día laborable: las cuatro calzadas con tráfico denso y lento (coches y algún camión), pocos peatones en la mediana, sin viento fuerte. Es una situación habitual, no el caso extremo de la norma con la que se diseñó el puente [Estimado].",
  "cargas_supuestas": [
   {
    "carga": "Peso propio de la losa de hormigón",
    "valor": "≈ 120 kN/m",
    "cuenta": "0,22 m de espesor × 22 m de ancho × 25 kN/m³ ≈ 121 kN/m. Espesor de [Fuente 3]",
    "que_provoca": "Es la carga principal y permanente: flexión del tablero entre anclajes y tracción en todos los tirantes.",
    "en_modelo": true,
    "etiqueta": "Estimado"
   },
   {
    "carga": "Peso propio del acero del tablero",
    "valor": "≈ 55 kN/m",
    "cuenta": "Cajón de 8,30 m de ancho y costillas laterales: del orden de 2,5 kN por m² de tablero × 22 m",
    "que_provoca": "Lo mismo que la losa. Es ligero para su rigidez: por eso se eligió acero.",
    "en_modelo": true,
    "etiqueta": "Estimado"
   },
   {
    "carga": "Cargas muertas",
    "valor": "≈ 40 kN/m",
    "cuenta": "Asfalto de 8 cm en unos 15 m de calzada: 0,08 × 15 × 23 ≈ 28 kN/m; aceras, mediana, barandillas e impostas ≈ 12 kN/m",
    "que_provoca": "Permanentes, como el peso propio. No aportan resistencia.",
    "en_modelo": true,
    "etiqueta": "Estimado"
   },
   {
    "carga": "Tráfico en hora punta",
    "valor": "≈ 30 kN/m",
    "cuenta": "4 carriles en cola. Por carril, un turismo de 15 kN cada 7 m ≈ 2 kN/m, y un camión de 250 kN cada 50 m ≈ 5 kN/m: unos 7 kN/m por carril × 4 ≈ 28 kN/m. Peatones en la mediana: 5,8 m × 0,3 kN/m² ≈ 2 kN/m",
    "que_provoca": "Variable: más flexión del tablero, más tracción en los tirantes y más flecha. Es solo un 12 % de la carga total: en un puente de este tamaño la carga dominante es el peso propio.",
    "en_modelo": true,
    "etiqueta": "Estimado"
   },
   {
    "carga": "Viento",
    "valor": "≈ 1 kN/m² lateral",
    "cuenta": "Viento fuerte de unos 100 km/h: presión ≈ 0,5 kN/m² × coeficientes de forma ≈ 1 kN/m² sobre unos 3 m de canto con barandillas ≈ 3 kN/m horizontales",
    "que_provoca": "Flexión lateral del tablero y del pilono y vibración de los tirantes (por eso llevan vainas y amortiguadores). No actúa en el plano del modelo.",
    "en_modelo": false,
    "etiqueta": "Estimado"
   },
   {
    "carga": "Temperatura",
    "valor": "± 25 °C",
    "cuenta": "El acero se alarga 0,012 mm por metro y grado: 102 m × 25 °C × 0,012 ≈ 30 mm",
    "que_provoca": "Dilataciones y contracciones del tablero; por eso un extremo apoya sobre un aparato deslizante y hay junta de dilatación.",
    "en_modelo": false,
    "etiqueta": "Estimado"
   }
  ],
  "materiales": [
   {
    "parte": "Tablero",
    "material": "Mixto: cajón cerrado de acero de 8,30 m de ancho (en el centro del tablero) con costillas laterales que llevan la losa hasta los 22 m de ancho total; encima, losa de hormigón armado de 22 cm de espesor. Canto total 1,78 m",
    "por_que": "El hormigón queda arriba, donde trabaja a compresión y sirve de suelo para el asfalto; el acero queda abajo y en las costillas, donde hay tracción. El cajón cerrado resiste bien la torsión, necesaria con un solo plano de tirantes en el centro [Fuente 3].",
    "limites": "Acero estructural (tipo S355): límite elástico ≈ 355 MPa. Hormigón (tipo HA-35): ≈ 35 MPa a compresión, solo ≈ 3 MPa a tracción, por eso se arma con barras de acero. En servicio se suele trabajar por debajo del 50 al 60 % de estos valores.",
    "etiqueta": "Estimado"
   },
   {
    "parte": "Pilono",
    "material": "Acero: dos cartabones de chapa soldada pintados de blanco, con la cabeza de anclaje en rojo",
    "por_que": "Pesa mucho menos que uno de hormigón y permite la forma inclinada y esbelta; el proyecto cambió el hormigón del puente de Valladolid por acero [Fuente 2].",
    "limites": "Acero estructural: ≈ 355 MPa. Al estar comprimido y ser esbelto, lo que limita no es la resistencia sino el pandeo: se rigidiza con chapas interiores.",
    "etiqueta": "Fuente 2"
   },
   {
    "parte": "Tirantes",
    "material": "Cables de acero de alta resistencia con vaina de polietileno",
    "por_que": "Solo trabajan a tracción, donde el acero de alta resistencia rinde unas cinco veces más que el acero normal [Fuente 3].",
    "limites": "Cordones de acero: rotura ≈ 1860 MPa. En servicio se limitan a ≈ 45 % de la rotura por fatiga: unos 800 MPa.",
    "etiqueta": "Estimado"
   },
   {
    "parte": "Estribo contrapeso y cimentación",
    "material": "Hormigón armado, semienterrado",
    "por_que": "Su función es aportar peso: su peso es lo que ancla las retenidas del pilono [Fuente 1].",
    "limites": "Hormigón: ≈ 30 MPa a compresión; las tracciones las toman las armaduras.",
    "etiqueta": "Fuente 1"
   }
  ],
  "piezas": [
   {
    "elemento": "tirante",
    "titulo": "Tirantes",
    "como_trabaja": "Son nueve parejas de cables. Cada pareja sostiene un trozo de tablero de unos 9 m y tira de él hacia la cabeza del pilono. Solo pueden trabajar a tracción. Los más lejanos están más cerca de la horizontal: para dar la misma fuerza hacia arriba tienen que tirar más. El último, además, sujeta un tramo más largo, y por eso es el más cargado.",
     "explica_reparto": true,
    "seccion": {
     "forma": "cordones",
     "n_piezas": 2,
     "n_cordones": 43,
     "d_m": 0.16
    },
    "nota_seccion": "Cada tirante es una pareja de cables. El número de cordones es una estimación.",
    "material": "Cordones de acero de alta resistencia, con rotura de unos 1860 MPa, dentro de una vaina de polietileno que los protege del agua [Estimado].",
    "limite_MPa": 837,
    "limite_texto": "45 % de la rotura, por fatiga",
    "por_que_seccion": "Un cable no necesita forma, solo área: en tracción pura toda la sección trabaja igual (σ = N/A). Se reparte en muchos cordones finos porque el acero fino es más resistente y se pueden cambiar uno a uno.",
    "etiqueta": "Estimado"
   },
   {
    "elemento": "retenida",
    "titulo": "Retenida (el tirante trasero)",
    "como_trabaja": "Los tirantes tiran de la cabeza del pilono hacia la autovía. La retenida tira hacia el otro lado y la equilibra. Recoge en una sola pieza la fuerza horizontal de los nueve tirantes, así que es la pieza más traccionada del puente, y la ancla en el estribo contrapeso.",
    "seccion": {
     "forma": "cajon",
     "n_piezas": 2,
     "b_m": 0.6,
     "h_m": 0.8,
     "t_m": 0.04
    },
    "nota_seccion": "Las fuentes solo dicen que es rígida; las medidas son una estimación.",
    "material": "Acero estructural tipo S355: límite elástico de unos 355 MPa [Estimado]. No es un cable, sino una pieza rígida [Fuente 1].",
    "limite_MPa": 215,
    "limite_texto": "60 % del límite elástico",
    "por_que_seccion": "Con acero normal, que resiste unas cuatro veces menos que el de los cables, hace falta mucha más área. A cambio es más rígida y la cabeza del pilono se mueve menos.",
    "etiqueta": "Estimado"
   },
   {
    "elemento": "pilono",
    "titulo": "Pilono",
    "como_trabaja": "Los tirantes y la retenida tiran de su cabeza hacia abajo desde los dos lados. Las fuerzas horizontales se anulan y queda una compresión muy grande que baja hasta la base. Como los dos lados están equilibrados, casi no se dobla.",
    "seccion": {
     "forma": "cajon",
     "n_piezas": 2,
     "b_m": 1.2,
     "h_m": 4,
     "t_m": 0.04
    },
    "nota_seccion": "Los cartabones cambian de ancho con la altura; esta es una sección media estimada.",
    "material": "Acero estructural en chapa soldada [Fuente 2], tipo S355: límite elástico de unos 355 MPa [Estimado].",
    "limite_MPa": 215,
    "limite_texto": "60 % del límite elástico",
    "por_que_seccion": "Comprimido y con 41 m de largo, el riesgo es el pandeo. Un cajón hueco aleja el material del eje: mucha inercia con poco peso.",
    "no_incluye": "El pandeo lateral, fuera del plano del dibujo, y el viento de lado. Suelen ser determinantes en un pilono y necesitan un modelo 3D.",
    "etiqueta": "Estimado"
   },
   {
    "elemento": "tablero",
    "nota_critica": "Aquí el flector es mayor porque los 18 m hasta el primer tirante no tienen apoyo intermedio.",
    "titulo": "Tablero",
    "como_trabaja": "Trabaja de dos formas a la vez. Es una viga apoyada en los tirantes cada 9 m, así que tiene flector y cortante. Y además está comprimido: cada tirante, al ir inclinado, lo empuja hacia el pilono, y esas compresiones se van sumando. Por eso el axil crece a escalones y es máximo junto al pilono.",
    "seccion": {
     "forma": "cajon_losa",
     "b_m": 22,
     "h_m": 1.78,
     "t_losa_m": 0.22,
     "b_cajon_m": 8.3,
     "t_ala_m": 0.014,
     "t_alma_m": 0.015
    },
    "nota_seccion": "Anchos, altura y losa son datos publicados [Fuente 3]; el grosor de las chapas es una estimación [Estimado].",
    "material": "Mixto: losa de hormigón arriba y cajón de acero S355 debajo, unidos para trabajar juntos [Fuente 3].",
    "limite_MPa": 215,
    "limite_sup_MPa": 16,
    "limite_texto": "60 % del límite elástico del acero",
    "por_que_seccion": "Los 8,30 m son el ancho del cajón, no su altura. La losa solo tiene 22 cm porque es una placa: es ancha y va apoyada en el cajón y en las costillas. La altura de todo el conjunto es de 1,78 m, muy poca para salvar 102 m, y es posible porque los tirantes lo sujetan cada 9 m.",
    "no_incluye": "La torsión. Los tirantes van en un solo plano central, así que el tráfico cargado a un lado retuerce el tablero, y eso lo resiste el cajón cerrado. Hay una estimación más abajo, en «Torsión: el tráfico en un solo lado».",
    "etiqueta": "Fuente 3"
   }
  ]
 },
 "foto": "demo.jpg"
};
