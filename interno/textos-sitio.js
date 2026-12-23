// ═══════════════════════════════════════════════════════════════
//  CASAVERDE 2.0 — textos-sitio.js
//  Textos por defecto del SITIO PÚBLICO, en los tres idiomas.
//
//  FUENTE ÚNICA. Lo importan CUATRO lados:
//   · index.html de la raíz (la portada).
//   · la-casa.html de la raíz (el acuerdo de convivencia) — desde T11.45.
//   · opiniones.html de la raíz (las reseñas de Airbnb) — desde T11.47.
//   · interno/editar.html (el editor visual) — cuál es el texto de fábrica y cuál escribió alguien
//     de cada campo, así se ve qué dice el sitio HOY antes de editarlo.
//
//  Antes vivían dentro del sitio público y el panel no los conocía: por eso
//  el editor abría con todos los campos en blanco aunque el sitio mostrara
//  texto, y no había forma de saber de dónde se partía (T11.4).
//
//  Prioridad al mostrar en el sitio: config/sitio → este archivo → la clave.
//
//  Todo texto se edita desde el EDITOR VISUAL (interno/editar.html), que edita cualquier cosa
//  que lleve data-t, encima del sitio. Desde el 24-nov-2026 no hay otro camino: el formulario de
//  cabanas.html que editaba nueve claves se retiró (ver EDITABLES abajo).
//
//  ⚠⚠ LAS CLAVES NO PUEDEN LLEVAR PUNTO. NUNCA. ⚠⚠
//  El editor guarda con updateDoc y el camino 'textos.es.LACLAVE'. Firestore
//  lee CADA punto de ese camino como un nivel de anidamiento. Una clave
//  llamada 'casa.r.ruido.t' se guardaría como
//      textos → es → casa → r → ruido → t
//  mientras el sitio lee la clave LITERAL TEXTOS.es['casa.r.ruido.t'], que no
//  existe. Resultado: el texto se guarda bien, no da ningún error, y el sitio
//  sigue mostrando el del diccionario para siempre. Es de los fallos peores
//  que hay — se escribe, se guarda, dice "✓ Sitio actualizado" y no pasa nada.
//  Por eso las claves de la página 'La casa' se separan con GUIÓN BAJO:
//  'casa_r_ruido_t', no 'casa.r.ruido.t'. editar.html tiene además una
//  defensa que se niega a guardar una clave con punto y lo dice (T11.46).
//
//  ⚠ TODA clave que el sitio use con data-t o t() TIENE que existir acá, en
//  los tres idiomas. Si falta, t() cae hasta su último respaldo y escribe
//  EL NOMBRE DE LA CLAVE en la pantalla: el pie del sitio mostró la palabra
//  suelta "recuerdos" en vez de la frase durante todo el tiempo que faltó
//  'recuerdos' en esta tabla (T11.16). El fallo no da error en ningún lado
//  — se ve, y solo si alguien mira.
//
//  ── SOBRE LAS LISTAS (T11.45) ──────────────────────────────────
//  Las listas de la página 'La casa' NO son arrays: cada renglón es su
//  propia clave ('casa_lp_1', 'casa_lp_2'…). Es a propósito. Un array en
//  config/sitio habría obligado a inventar un mecanismo de edición nuevo,
//  a codificarlo para Firestore y a que el traductor lo tratara como caso
//  especial. Con una clave por renglón, el editor visual y el traductor
//  que ya existen los toman sin una línea de código nueva.
//  El precio: la CANTIDAD de renglones vive en el HTML. Para agregar uno
//  hay que tocar la página. Para un reglamento, que cambia una vez por
//  año, es el precio correcto.
//
//  ── SOBRE LO QUE VARÍA POR APARTAMENTO ─────────────────────────
//  El aire acondicionado, la capacidad y el acceso (escalera o planta baja)
//  NO están acá y no pueden estarlo: son distintos en cada apartamento y
//  escribirlos en la página general dejaría mal descritos a dos de tres.
//  Van en 'cabanas/{id}.amenities', que el index ya pinta bajo cada ficha.
//  La clave 'casa_varia_p' es la que manda a mirar ahí.
// ═══════════════════════════════════════════════════════════════

export const T = {

  /* ─────────────────────────── PORTUGUÊS ─────────────────────── */
  pt: {
    consultar:'Consultar', titulo:'A três quadras do mar, cercado de verde',
    // Precios (tarifas-2, 30-nov-2026): el sitio muestra el precio de ESTAS fechas, calculado con las temporadas
    // de «Tarifas» (antes: «de temporada BAJA», T11.58).
    // ⚠ Sin etiquetas HTML acá: el sitio pinta con textContent y el editor
    // visual edita con contenteditable, así que un <b> se vería literal en
    // la página y se guardaría como texto al editarlo. Para destacar se
    // usa CSS sobre el elemento, no marcas dentro del texto.
    'precioRef':'Preço de referência destes dias: muda com a temporada, as datas e o número de pessoas. Peça um orçamento para o seu caso.',
    'pedirPresu':'Pedir orçamento',
    'precioAviso':'Os preços que mostramos são de referência. Cada estadia é diferente: consulte um orçamento para a sua situação e fale conosco pelo WhatsApp. Escolha o espaço e as datas e mostramos um preço estimado (hospedagem + limpeza).',
    // tarifas-3 (30-nov-2026, Mauro): los precios son de REFERENCIA; se invita a pedir presupuesto y se ofrecen paquetes para grupos.
    'presuNota':'O preço final confirmamos pelo WhatsApp.',
    'presuMsj':'Podem me passar um orçamento?',
    'grupoT':'Vêm em grupo?',
    'grupoP':'Montamos pacotes para grupos grandes alugando várias cabanas juntas, e atendemos pedidos especiais: estadias longas, famílias numerosas, encontros ou datas flexíveis. Conte o que precisam e preparamos um orçamento.',
    'grupoBtn':'Pedir um pacote pelo WhatsApp',
    'grupoMsj':'Olá! Somos um grupo e queremos consultar um pacote com várias cabanas. Somos __ pessoas, para as datas __.',
    'paxGrupo':'Para {n} pessoas podemos montar um pacote com várias cabanas: peça um orçamento pelo WhatsApp.',
    bajada:'Cabanas e apartamentos em Canasvieiras, Florianópolis. Piscina, churrasqueira e espaço para toda a família.',
    c1:'Piscina', c2:'Churrasqueira', c3:'3 quadras do mar', c4:'Wi-Fi',
    c5:'Lavanderia', c6:'Estacionamento interno', c7:'Pertinho do centrinho', c8:'Caiaques', c9:'Pátio coberto',
    hero_ver:'Ver os espaços',
    // 23-nov-2026: el bloque que explica el predio entero (lo reescribe Mauro desde el editor visual; admite varios párrafos)
    predio_t:'Sobre a Casa Verde Canas',
    predio_p:'Um terreno com várias cabanas e apartamentos, a três quadras da praia de Canasvieiras, numa área residencial tranquila e a sete quadras do centro comercial. Piscina, churrasqueira, terraço coberto com redes, sala comum com TV e estacionamento, compartilhados por todos.',
    pie_lugar:'Canasvieiras, Florianópolis — SC, Brasil',
    tCabanas:'Nossos espaços', tComunes:'Áreas comuns', tConsulta:'Consultar disponibilidade',
    lCabana:'Espaço', lIn:'Entrada', lOut:'Saída', lPax:'Pessoas',
    elegir:'Escolha o espaço e as datas.', pedir:'Pedir orçamento pelo WhatsApp',
    cargando:'Carregando…', pie:'Reservas e consultas pelo WhatsApp.', panel:'Acesso da equipe',
    libre:'Disponível nessas datas', ocupado:'Ocupado nessas datas',
    estimado:'Preço de referência', limpTxt:'limpeza', extraTxt:'pessoas extra', minNoches:'Nessas datas o mínimo é de {n} noites',
    lOcupado:'Ocupado', lElegido:'Suas datas', elegirIn:'Escolha o dia de entrada',
    recuerdos:'Lembranças dos nossos hóspedes',

    // ── Opiniões (T11.47) ──
    // NUNCA traduzir o texto de uma opinião: é palavra de outra pessoa.
    // Estas chaves são só os rótulos ao redor.
    'opi_t':'O que dizem quem já veio',
    'rec_t':'O que recomendamos na região',
    'reco_t':'O que recomendamos na região',
    'reco_p':'Lugares, sabores e delícias de amigos nossos para encomendar.',
    'reco_ver':'Ver todas as recomendações',
    'verFicha':'Ver detalhes (em espanhol)',
    'opi_p':'Opiniões deixadas no Airbnb por quem se hospedou aqui. Cada anúncio tem seu link para conferir o original.',
    'opi_ver':'Verificar no Airbnb',
    'opi_en':'opiniões',
    'opi_mas':'Ver todas as opiniões',
    'opi_menos':'Ver menos',
    'opi_volver':'Voltar ao início',
    elegirOut:'Agora o dia de saída', chocan:'Há dias ocupados no meio. Escolha outro período.',
    noches:'noites', hasta:'até', pers:'pessoas', desde:'a partir de', noite:'a noite',
    libresTit:'O que está livre', libreAgora:'Livre agora', libreHasta:'Livre até o dia {d}', libreProx:'Próxima data livre: {d}',
    libreNada:'Sem datas livres nos próximos 60 dias', libreEsas:'Livre nessas datas', ocupEsas:'Ocupado nessas datas',

    // ── Resumo na portada ──
    'casa_res_t':'Como funciona a casa',
    'casa_res_p':'Horários, o que tem e o nosso acordo de convivência.',
    'casa_res_c1':'Entrada 14h · saída 10h',
    'casa_res_c2':'Silêncio das 23h às 8h',
    'casa_res_c3':'Não se fuma dentro',
    'casa_res_c4':'Sem animais de estimação',
    'casa_res_link':'Ver tudo antes de chegar',

    // ── Página "Como funciona a casa" ──
    'casa_volver':'Voltar ao início',
    'casa_titulo':'Como funciona a casa',
    'casa_bajada':'O que convém saber antes de chegar e durante a estadia: o que tem, como nos organizamos e em que horários esperamos você.',

    'casa_prop_t':'A propriedade',
    'casa_prop_p1':'No terreno há vários apartamentos. Três são alugados por temporada; os outros têm inquilinos permanentes. Nós também moramos aqui.',
    'casa_prop_p2':'Cada apartamento tem a sua privacidade. Os espaços externos são compartilhados por todos, então sempre há movimento de gente.',
    'casa_prop_p3':'Estamos a três quadras da praia de Canasvieiras, num terreno arborizado.',

    'casa_comunes_t':'Os espaços compartilhados',
    'casa_comunes_p1':'Lá fora estão a piscina, a churrasqueira, o terraço coberto com redes, a sala com TV, os jogos de mesa, a lavanderia e o estacionamento fechado. São de uso compartilhado e estão aí para serem usados.',

    'casa_hay_t':'O que tem',
    'casa_g_propiedad':'Na propriedade, para todos',
    'casa_lp_1':'Piscina',
    'casa_lp_2':'Churrasqueira',
    'casa_lp_3':'Terraço coberto com redes',
    'casa_lp_4':'Mesa ao ar livre',
    'casa_lp_5':'Chuveiro externo',
    'casa_lp_6':'Máquina de lavar, sem custo',
    'casa_lp_7':'Varal',
    'casa_lp_8':'Estacionamento fechado, sem custo',
    'casa_lp_9':'Wi-Fi',
    'casa_lp_10':'TV e jogos de mesa na sala comum',
    'casa_lp_11':'Caiaque',

    'casa_g_depto':'Em cada apartamento',
    'casa_ld_1':'Cozinha equipada: geladeira, forno, torradeira, panelas, frigideiras, óleo, sal e pimenta',
    'casa_ld_2':'Pratos, copos, xícaras e talheres',
    'casa_ld_3':'Roupa de cama',
    'casa_ld_4':'Armário e cabides',
    'casa_ld_5':'Água quente',
    'casa_ld_6':'Ventiladores',

    'casa_varia_t':'O que muda de um apartamento para outro',
    'casa_varia_p':'Não são todos iguais. O ar-condicionado, a capacidade e se o acesso é por escada ou no nível do chão estão na ficha de cada um.',

    'casa_nohay_t':'O que não tem',
    'casa_nohay_1':'Secadora de roupa. Há máquina de lavar e varal.',

    'casa_hor_t':'Horários',
    'casa_hor_kin':'Entrada',
    'casa_hor_in':'a partir das 14h',
    'casa_hor_kout':'Saída',
    'casa_hor_out':'até as 10h',
    'casa_hor_nota':'Se precisar de outro horário, escreva para nós: quando o apartamento está livre, quase sempre dá.',

    'casa_recibe_t':'Quem recebe você',
    'casa_recibe_p1':'Na temporada estamos nós. Fora da temporada quem recebe é o Esteban, coanfitrião da casa.',

    'casa_reglas_t':'Nosso acordo de convivência',
    'casa_reglas_bajada':'Somos várias famílias dividindo o mesmo terreno, algumas o ano inteiro. Estas são as coisas que pedimos, com o motivo de cada uma.',

    'casa_r_pax_t':'A capacidade de cada apartamento está na sua ficha',
    'casa_r_pax_p':'Está definida pelo tamanho real do espaço. Se forem mais pessoas, escreva antes: às vezes dá para acomodar em outro apartamento.',
    'casa_r_puerta_t':'Porta externa trancada',
    'casa_r_puerta_p':'É uma propriedade aberta e moram famílias aqui o ano inteiro.',
    'casa_r_visitas_t':'Só pessoas hospedadas',
    'casa_r_visitas_p':'Se quiser receber alguém, consulte antes.',
    'casa_r_ruido_t':'Silêncio das 23h às 8h',
    'casa_r_ruido_p':'Há gente dormindo a poucos metros, e alguns trabalham no dia seguinte.',
    'casa_r_fiestas_t':'Sem festas nem eventos',
    'casa_r_fiestas_p':'O terreno é pequeno: uma festa num apartamento se escuta em todos.',
    'casa_r_fumar_t':'Não se fuma dentro',
    'casa_r_fumar_p':'O cheiro fica nas cortinas e nos colchões, e sobra para quem vem depois. Lá fora, sem problema.',
    'casa_r_ducha_t':'Chuveiro externo antes da piscina e ao voltar da praia',
    'casa_r_ducha_p':'O protetor solar estraga a água da piscina e a areia entope o encanamento.',
    'casa_r_mascotas_t':'Sem animais de estimação',
    'casa_r_mascotas_p':'Com vários apartamentos dividindo pátio e piscina não temos como garantir que sirva para todos.',
    'casa_r_luces_t':'Luzes e ventiladores desligados ao sair',
    'casa_r_luces_p':'Na temporada a conta dispara.',
    'casa_r_fotos_t':'Fotografia ou vídeo comercial, só com autorização',
    'casa_r_fotos_p':'Uso pessoal, o quanto quiser.',

    'casa_camaras_t':'Câmeras',
    'casa_camaras_p':'Há câmeras em dois lugares: o portão da rua e o estacionamento. Não há câmeras dentro dos apartamentos, nem na piscina, nem no terraço.',

    'casa_largas_t':'Estadias longas',
    'casa_largas_p':'Recebemos estadias de 28 dias ou mais. Escreva para nós e montamos um preço.',

    'casa_dudas_t':'Alguma dúvida?',
    'casa_dudas_p':'Escreva pelo WhatsApp. Preferimos mil vezes resolver antes da sua chegada do que depois.',
    'casa_version':'Vigente desde agosto de 2026.',
    'casa_bienv_t':'Bem-vindos à Casa Verde Canas',
    'casa_bienv_p':'É uma alegria ter vocês aqui. Sintam-se em casa: enquanto estiverem aqui, este espaço é de vocês. Nas abas acima vocês encontram como tudo funciona: a hospedagem, os espaços de todos e o que combinamos para conviver bem.',
    'casa_tucab_t':'Seu alojamento',
    'casa_guia_t':'Para aproveitar bem o alojamento',
    'casa_inv_t':'O que há no alojamento',
    'casa_inv_p':'É a lista que conferimos na chegada e na saída. Se algo quebrar ou faltar, avisem: sem problema.',
    'casa_uso_t':'Como usar o que é de todos',
    'casa_lav_t':'A máquina de lavar',
    'casa_lav_p':'A máquina de lavar fica aqui na área de serviço, é de todos e não tem custo. Para todos poderem usar:',
    'casa_lav_1':'Girem sempre o botão para «DESL.» (desligado) e depois escolham o programa de novo.',
    'casa_lav_2':'A gente recomenda o «Rápido», dura uns 40 minutos.',
    'casa_lav_3':'Assim que terminar, tirem a roupa, para ficar livre para os outros.',
    'casa_lav_4':'Se levarem algum cesto, depois deixem de volta na área para quem vier.',
    'casa_lav_foto':'Este é o painel: no botão grande escolhem o programa e «DESL.» é desligado.',
    'casa_comun_t':'Os espaços de todos',
    'casa_comun_p':'A churrasqueira, a sala de jogos com TV e o espaço das redes estão à disposição de todos. Pedimos que deixem tudo em ordem e bem cuidado ao terminar, como gostariam de encontrar.',
    'casa_ayuda_t':'Estamos à disposição',
    'casa_ayuda_p':'Se tiverem uma sugestão, um pedido ou se algo não funcionar como esperavam, escrevam para nós sem hesitar: não é incômodo nenhum, faz parte de recebê-los. Algumas coisas da casa são antigas e podem dar trabalho na primeira vez.',
    'casa_ayuda_btn':'Falar conosco pelo WhatsApp',
    'casa_libro_t':'O livro de visitas',
    'casa_libro_p':'Adoraríamos que vocês deixassem uma lembrança: uma foto destes dias e algumas palavras. Valorizamos muito: é o nosso livro de visitas, e assim a casa vai guardando a sua história. Revisamos antes de publicar no site.',
    'casa_libro_btn':'Deixar minha lembrança',
    'casa_clave_t':'Não conseguimos abrir a guia da sua hospedagem',
    'casa_clave_p':'O código QR que você escaneou não é mais válido (pode ter sido substituído) ou o link foi cortado. Escaneie de novo o QR da sua hospedagem; se continuar assim, nos avise pelo WhatsApp e resolvemos.',
    // la-casa-3 (7-dic-2026): pestañas, la casa de un vistazo, la piscina, el parrillero (y su reserva) y la sala con la TV.
    'casa_tab_inicio':'Boas-vindas',
    'casa_tab_aloj':'Sua hospedagem',
    'casa_tab_espacios':'Áreas comuns',
    'casa_tab_acuerdo':'Convivência',
    'casa_tab_casa':'A casa',
    'casa_donde':'Vocês estão em',
    'casa_est_n':'Vocês estão com a gente até o dia {f}. Faltam {n} noites 🌿',
    'casa_est_1':'Vocês estão com a gente até o dia {f}. Falta 1 noite 🌿',
    'casa_est_hoy':'Hoje é o último dia de vocês. Obrigada por nos escolherem, voltem logo!',
    'casa_libro_p_sal':'Antes de ir, deixem uma foto e algumas palavras desses dias. Vamos adorar guardar!',
    'casa_tel':'Nosso WhatsApp:',
    'casa_vistazo_t':'A casa num relance',
    'casa_at_aloj':'O guia e o que tem dentro.',
    'casa_at_pile':'Uma ducha antes de entrar, sempre.',
    'casa_at_parr':'É de todos e pode ser reservada.',
    'casa_at_tv':'Como ligar e transmitir.',
    'casa_at_lav':'Sem custo, para todos.',
    'casa_at_acuerdo':'O que pedimos e por quê.',
    'casa_at_casa':'Horários, o que tem e quem recebe vocês.',
    'casa_pile_t':'A piscina',
    'casa_pile_p1':'A piscina a gente limpa e cuida todos os dias.',
    'casa_pile_p2':'Deixa eu contar: se alguém entra com areia, protetor, sal do mar ou terra, isso fica na água e leva tempo para tirar. Com um gesto simples de todos, a água fica gostosa por muito mais tempo.',
    'casa_pile_1':'Antes de entrar, uma ducha lá fora. Em poucos segundos já sai a areia, o sal e o protetor.',
    'casa_pile_2':'E isso é importante: a piscina não é para se lavar nem se enxaguar, para isso tem a ducha.',
    'casa_pile_3':'Se virem algo estranho na água, avisem que a gente resolve.',
    'casa_pile_4':'A cada três noites, principalmente na temporada, a piscina fecha um pouco mais cedo para a decantação: a sujeira desce ao fundo e depois a gente aspira. Nessa noite vocês vão ver uma corda com um cartaz; enquanto ela estiver ali, não dá para entrar na água. Reabre na manhã seguinte, depois de aspirada. Os dias podem variar: o cartaz avisa.',
    'casa_pile_gracias':'Obrigada por cuidar, assim todos aproveitam 😊',
    'casa_parr_t':'A churrasqueira',
    'casa_parr_p1':'A churrasqueira é de todos. Se não se importarem em dividir, usem quando quiserem, sem avisar.',
    'casa_parr_p2':'Se quiserem só para vocês (um churrasco em família, um aniversário), reservem um turno aqui embaixo. Reserva-se a churrasqueira com a mesa; a piscina, as redes e o resto continuam de todos.',
    'casa_parr_1':'Antes de acender o fogo, vejam aqui embaixo se o turno está livre.',
    'casa_parr_2':'Quando terminarem, apaguem bem o fogo e deixem churrasqueira, mesa e chão limpos, como gostariam de encontrar.',
    'casa_parr_3':'O lixo e os restos de comida vão para as lixeiras, e as cinzas só quando estiverem frias.',
    'casa_parr_4':'Às 23h começa o silêncio, na churrasqueira também.',
    'casa_parr_res_t':'Reservar a churrasqueira',
    'casa_parr_res_p':'Escolham o dia e o turno. O que já está reservado aparece ocupado. Se quiserem cancelar, é aqui mesmo, deste celular, ou é só escrever para a gente.',
    'casa_parr_sinclave':'Para reservar, abram esta página pelo QR da sua hospedagem.',
    'casa_parr_mediodia':'Almoço',
    'casa_parr_noche':'Noite',
    'casa_parr_libre':'Livre',
    'casa_parr_ocupado':'Reservada',
    'casa_parr_tuyo':'De vocês · toque para cancelar',
    'casa_parr_suyo':'Reservada pela sua hospedagem',
    'casa_parr_confirmar':'Reservar a churrasqueira para vocês em {cuando}?',
    'casa_parr_cancelar_q':'Cancelar a reserva da churrasqueira de {cuando}?',
    'casa_parr_ok':'Pronto: a churrasqueira está reservada para vocês em {cuando}. Aproveitem!',
    'casa_parr_err':'Não foi possível reservar. Talvez alguém tenha acabado de reservar ou falte conexão: tentem outro turno ou nos escrevam.',
    'casa_parr_cancelado':'Reserva cancelada: o turno ficou livre.',
    'casa_parr_tope':'Vocês já têm dois turnos reservados. Para outro, nos escrevam.',
    'casa_parr_guardando':'Reservando…',
    'casa_tv_t':'A TV do Pátio comum',
    'casa_tv_p':'A TV do Pátio comum é de todos. Não precisa de controle: usa-se com os botões da lateral e com o celular. Os botões ficaram um pouco apertados e é difícil de ver, por isso deixamos a foto para vocês acharem. Dá para alcançar bem.',
    'casa_tv_1':'Primeiro, o botão de energia ⏻/I (embaixo, na lateral) tem que estar ligado.',
    'casa_tv_2':'Apertem ∧+ ou ∨− (as teclas de canal e volume) um segundinho e a TV liga.',
    'casa_tv_3':'O Chromecast já está conectado e na Wi-Fi da Casa Verde. Conectem o celular ou o computador nessa mesma rede, abram o YouTube ou outro app que permita transmitir e toquem no ícone de transmitir (Cast).',
    'casa_tv_4':'Se a imagem não aparecer, vão apertando AV até sair a tela do Chromecast.',
    'casa_tv_5':'Quando terminarem, desliguem no botão ⏻/I e deixem desligada. Qualquer coisa, é só chamar.',
    'casa_tv_foto':'A lateral da TV: embaixo o botão ⏻/I e em cima as teclas ∧+ e ∨−.',
    'casa_kay_t':'Caiaques e coisas de praia',
    'casa_at_kay':'Em duas pessoas e com cuidado.',
    'casa_kay_p':'No depósito, ao lado do Pátio comum, ficam os caiaques, os remos, os coletes e algumas coisas de praia. São para vocês usarem.',
    'casa_kay_1':'Olha como eles ficam: os caiaques pendurados no teto, presos atrás, e a ponta apoiada numa madeira contra a parede.',
    'casa_kay_2':'Para soltar atrás, usem uma cadeira ou peçam a alguém bem alto.',
    'casa_kay_3':'Não desçam de uma vez: segurem, soltem atrás e puxem até a ponta sair da madeira. Em dois é facílimo.',
    'casa_kay_4':'Cuidem com carinho para não bater.',
    'casa_kay_5':'Levem os remos e usem o colete na água.',
    'casa_kay_foto':'É assim que os caiaques ficam guardados, pendurados no teto.',
    'casa_r_tv_t':'A TV da sala, desligada quando ninguém usa',
    'casa_r_tv_p':'É de todos: assim quem vem depois a encontra em ordem, e não gasta à toa.'
  },

  /* ─────────────────────────── ESPAÑOL ───────────────────────── */
  es: {
    consultar:'Consultar', titulo:'A tres cuadras del mar, rodeado de verde',
    // Precios: lo publicado es de temporada BAJA y hay que decirlo (T11.58).
    'precioRef':'Precio de referencia de estos días: cambia con la temporada, las fechas y la cantidad de personas. Pedí un presupuesto para tu caso.',
    'pedirPresu':'Pedir presupuesto',
    'precioAviso':'Los precios que mostramos son de referencia. Cada estadía es distinta: consultá un presupuesto para tu situación particular y escribinos por WhatsApp. Elegí el espacio y las fechas y te mostramos un precio estimado (alojamiento + limpieza).',
    // tarifas-3 (30-nov-2026, Mauro): los precios son de REFERENCIA; se invita a pedir presupuesto y se ofrecen paquetes para grupos.
    'presuNota':'El precio final te lo confirmamos por WhatsApp.',
    'presuMsj':'¿Me pasan un presupuesto?',
    'grupoT':'¿Vienen en grupo?',
    'grupoP':'Armamos paquetes para grupos grandes alquilando varias cabañas juntas, y atendemos pedidos especiales: estadías largas, familias numerosas, encuentros o fechas flexibles. Contanos qué necesitan y te preparamos un presupuesto.',
    'grupoBtn':'Pedir un paquete por WhatsApp',
    'grupoMsj':'¡Hola! Somos un grupo y queremos consultar por un paquete con varias cabañas. Somos __ personas, para las fechas __.',
    'paxGrupo':'Para {n} personas podemos armar un paquete con varias cabañas: pedí un presupuesto por WhatsApp.',
    bajada:'Cabañas y departamentos en Canasvieiras, Florianópolis. Piscina, parrilla y lugar para toda la familia.',
    c1:'Piscina', c2:'Parrilla', c3:'3 cuadras del mar', c4:'Wi-Fi',
    c5:'Lavandería', c6:'Estacionamiento interno', c7:'Cerca del centrinho', c8:'Kayaks', c9:'Patio techado',
    hero_ver:'Ver los espacios',
    predio_t:'Sobre Casa Verde Canas',
    predio_p:'Un predio con varias cabañas y apartamentos, a tres cuadras de la playa de Canasvieiras, en una zona residencial tranquila y a siete cuadras del centro comercial. Piscina, parrilla, terraza techada con hamacas, sala común con TV y estacionamiento, compartidos por todos.',
    pie_lugar:'Canasvieiras, Florianópolis — SC, Brasil',
    tCabanas:'Nuestros espacios', tComunes:'Áreas comunes', tConsulta:'Consultar disponibilidad',
    lCabana:'Espacio', lIn:'Entrada', lOut:'Salida', lPax:'Personas',
    elegir:'Elegí el espacio y las fechas.', pedir:'Pedir presupuesto por WhatsApp',
    cargando:'Cargando…', pie:'Reservas y consultas por WhatsApp.', panel:'Acceso del equipo',
    libre:'Disponible en esas fechas', ocupado:'Ocupado en esas fechas',
    estimado:'Precio de referencia', limpTxt:'limpieza', extraTxt:'personas extra', minNoches:'En esas fechas el mínimo es de {n} noches',
    lOcupado:'Ocupado', lElegido:'Tus fechas', elegirIn:'Elegí el día de entrada',
    recuerdos:'Recuerdos de nuestros huéspedes',

    // ── Opiniones (T11.47) ──
    // NUNCA traducir el texto de una opinión: es palabra ajena.
    // Estas claves son solo los rótulos de alrededor.
    'opi_t':'Lo que dicen quienes ya vinieron',
    'rec_t':'Recomendaciones de la zona',
    'reco_t':'Lo que recomendamos en la zona',
    'reco_p':'Lugares, sabores y cosas ricas de amigos nuestros para pedir.',
    'reco_ver':'Ver todas las recomendaciones',
    'verFicha':'Ver ficha completa',
    'opi_p':'Opiniones dejadas en Airbnb por quienes se alojaron acá. Cada anuncio tiene su enlace para comprobar el original.',
    'opi_ver':'Verificar en Airbnb',
    'opi_en':'opiniones',
    'opi_mas':'Ver todas las opiniones',
    'opi_menos':'Ver menos',
    'opi_volver':'Volver al inicio',
    elegirOut:'Ahora el día de salida', chocan:'Hay días ocupados en el medio. Elegí otro período.',
    noches:'noches', hasta:'hasta', pers:'personas', desde:'desde', noite:'la noche',
    libresTit:'Lo que está libre', libreAgora:'Libre ahora', libreHasta:'Libre hasta el {d}', libreProx:'Próxima fecha libre: {d}',
    libreNada:'Sin fechas libres en los próximos 60 días', libreEsas:'Libre en esas fechas', ocupEsas:'Ocupado en esas fechas',

    // ── Resumen en la portada ──
    'casa_res_t':'Cómo funciona la casa',
    'casa_res_p':'Horarios, qué hay y nuestro acuerdo de convivencia.',
    'casa_res_c1':'Entrada 14:00 · salida 10:00',
    'casa_res_c2':'Silencio de 23:00 a 8:00',
    'casa_res_c3':'No se fuma adentro',
    'casa_res_c4':'Sin mascotas',
    'casa_res_link':'Ver todo antes de llegar',

    // ── Página "Cómo funciona la casa" ──
    'casa_volver':'Volver al inicio',
    'casa_titulo':'Cómo funciona la casa',
    'casa_bajada':'Lo que conviene saber antes de llegar y durante la estadía: qué hay, cómo nos organizamos y en qué horarios te esperamos.',

    'casa_prop_t':'La propiedad',
    'casa_prop_p1':'En el predio hay varios apartamentos. Tres se alquilan por temporada; los otros tienen inquilinos permanentes. Nosotros también vivimos acá.',
    'casa_prop_p2':'Cada apartamento tiene su privacidad. Los espacios de afuera son compartidos entre todos, así que siempre hay movimiento de gente.',
    'casa_prop_p3':'Estamos a tres cuadras de la playa de Canasvieiras, en un predio arbolado.',

    'casa_comunes_t':'Los espacios compartidos',
    'casa_comunes_p1':'Afuera están la piscina, el asador, la terraza techada con hamacas, el living con TV, los juegos de mesa, el lavadero y el estacionamiento cerrado. Son de uso compartido y están para usarlos.',

    'casa_hay_t':'Qué hay',
    'casa_g_propiedad':'En la propiedad, para todos',
    'casa_lp_1':'Piscina',
    'casa_lp_2':'Asador',
    'casa_lp_3':'Terraza techada con hamacas',
    'casa_lp_4':'Comedor al aire libre',
    'casa_lp_5':'Ducha exterior',
    'casa_lp_6':'Lavarropas sin cargo',
    'casa_lp_7':'Tendedero',
    'casa_lp_8':'Estacionamiento cerrado, sin cargo',
    'casa_lp_9':'Wi-Fi',
    'casa_lp_10':'Televisión y juegos de mesa en el living común',
    'casa_lp_11':'Kayak',

    'casa_g_depto':'En cada apartamento',
    'casa_ld_1':'Cocina equipada: heladera, horno, tostadora, ollas, sartenes, aceite, sal y pimienta',
    'casa_ld_2':'Platos, vasos, tazas y cubiertos',
    'casa_ld_3':'Ropa de cama',
    'casa_ld_4':'Placard y perchas',
    'casa_ld_5':'Agua caliente',
    'casa_ld_6':'Ventiladores',

    'casa_varia_t':'Lo que cambia de un apartamento a otro',
    'casa_varia_p':'No todos son iguales. El aire acondicionado, la capacidad y si el acceso es por escalera o a nivel del suelo están en la ficha de cada uno.',

    'casa_nohay_t':'Lo que no hay',
    'casa_nohay_1':'Secadora de ropa. Hay lavarropas y tendedero.',

    'casa_hor_t':'Horarios',
    'casa_hor_kin':'Llegada',
    'casa_hor_in':'desde las 14:00',
    'casa_hor_kout':'Salida',
    'casa_hor_out':'hasta las 10:00',
    'casa_hor_nota':'Si necesitás otro horario, escribinos: cuando el apartamento está libre, casi siempre se puede.',

    'casa_recibe_t':'Quién te recibe',
    'casa_recibe_p1':'En temporada estamos nosotros. Fuera de temporada te recibe Esteban, coanfitrión de la casa.',

    'casa_reglas_t':'Nuestro acuerdo de convivencia',
    'casa_reglas_bajada':'Somos varias familias compartiendo un mismo predio, algunas todo el año. Estas son las cosas que pedimos, con el motivo de cada una.',

    'casa_r_pax_t':'La capacidad de cada apartamento está en su ficha',
    'casa_r_pax_p':'Está fijada por el tamaño real del espacio. Si son más personas, escribinos antes: a veces se puede acomodar en otro apartamento.',
    'casa_r_puerta_t':'Puerta exterior cerrada con llave',
    'casa_r_puerta_p':'Es una propiedad abierta y viven familias acá todo el año.',
    'casa_r_visitas_t':'Solo personas alojadas',
    'casa_r_visitas_p':'Si querés recibir a alguien, consultanos antes.',
    'casa_r_ruido_t':'Silencio entre las 23:00 y las 8:00',
    'casa_r_ruido_p':'Hay gente durmiendo a pocos metros, y algunos trabajan al día siguiente.',
    'casa_r_fiestas_t':'Sin fiestas ni eventos',
    'casa_r_fiestas_p':'El predio es chico: una fiesta en un apartamento se escucha en todos.',
    'casa_r_fumar_t':'No se fuma adentro',
    'casa_r_fumar_p':'El olor queda en cortinas y colchones, y lo hereda el que viene después. Afuera, sin problema.',
    'casa_r_ducha_t':'Ducha exterior antes de la piscina y al volver de la playa',
    'casa_r_ducha_p':'El protector solar arruina el agua de la piscina y la arena tapa las cañerías.',
    'casa_r_mascotas_t':'Sin mascotas',
    'casa_r_mascotas_p':'Con varios apartamentos compartiendo patio y piscina no podemos garantizar que le venga bien a todos.',
    'casa_r_luces_t':'Luces y ventiladores apagados al salir',
    'casa_r_luces_p':'En temporada la cuenta se dispara.',
    'casa_r_fotos_t':'Fotografía o video comercial, solo con permiso',
    'casa_r_fotos_p':'Uso personal, todo el que quieras.',

    'casa_camaras_t':'Cámaras',
    'casa_camaras_p':'Hay cámaras en dos lugares: el portón que da a la calle y el estacionamiento. No hay cámaras dentro de los apartamentos, ni en la piscina, ni en la terraza.',

    'casa_largas_t':'Estadías largas',
    'casa_largas_p':'Recibimos estadías de 28 días o más. Escribinos y armamos un precio.',

    'casa_dudas_t':'¿Alguna duda?',
    'casa_dudas_p':'Escribinos por WhatsApp. Preferimos mil veces resolver algo antes de que llegues que después.',
    'casa_version':'Vigente desde agosto de 2026.',
    'casa_bienv_t':'Bienvenidos a Casa Verde Canas',
    'casa_bienv_p':'Nos alegra mucho tenerlos acá. Sientan esta casa como propia: mientras estén, este espacio es suyo. En las pestañas de arriba encuentran cómo funciona todo: su alojamiento, los espacios de todos y lo que acordamos para convivir bien.',
    'casa_tucab_t':'Su alojamiento',
    'casa_guia_t':'Para usar bien su alojamiento',
    'casa_inv_t':'Lo que hay en su alojamiento',
    'casa_inv_p':'Es la lista con la que contamos al llegar y al salir. Si algo se rompe o falta, avísennos: no pasa nada.',
    'casa_uso_t':'Cómo se usa lo de todos',
    'casa_lav_t':'El lavarropas',
    'casa_lav_p':'El lavarropas está aquí en el área de servicio, es de todos y no tiene costo. Para que todos puedan usarlo:',
    'casa_lav_1':'Giren siempre la perilla a «DESL.» (apagado) y después vuelvan a elegir el programa.',
    'casa_lav_2':'Les recomendamos el «Rápido», dura unos 40 minutos.',
    'casa_lav_3':'Apenas termine saquen la ropa, así queda libre para los demás.',
    'casa_lav_4':'Si se llevan algún canasto, después lo dejan otra vez en el área para el que venga.',
    'casa_lav_foto':'Este es el panel: con la perilla grande eligen el programa y «DESL.» es apagado.',
    'casa_comun_t':'Los espacios de todos',
    'casa_comun_p':'El parrillero, la sala de juegos con TV y el espacio de las hamacas están a disposición de todos. Les pedimos dejar todo en orden y bien cuidado cuando terminen, como les gustaría encontrarlo.',
    'casa_ayuda_t':'Estamos a disposición',
    'casa_ayuda_p':'Si tienen una sugerencia, un pedido o algo no funciona como esperaban, escríbannos sin dudar: no es ninguna molestia, es parte de recibirlos. Algunas cosas de la casa son antiguas y pueden costar la primera vez.',
    'casa_ayuda_btn':'Escribirnos por WhatsApp',
    'casa_libro_t':'El libro de visitas',
    'casa_libro_p':'Nos encantaría que nos dejen un recuerdo: una foto de estos días y unas palabras. Lo valoramos muchísimo: es nuestro libro de visitas y así la casa va guardando su historia. Lo revisamos antes de publicarlo en el sitio.',
    'casa_libro_btn':'Dejar mi recuerdo',
    'casa_clave_t':'No pudimos abrir la guía de tu alojamiento',
    'casa_clave_p':'El código QR que escaneaste ya no es válido (puede haber sido reemplazado) o el enlace se cortó. Volvé a escanear el QR de tu alojamiento; si sigue igual, avisanos por WhatsApp y lo resolvemos.',
    // la-casa-3 (7-dic-2026): pestañas, la casa de un vistazo, la piscina, el parrillero (y su reserva) y la sala con la TV.
    'casa_tab_inicio':'Bienvenida',
    'casa_tab_aloj':'Su alojamiento',
    'casa_tab_espacios':'Espacios comunes',
    'casa_tab_acuerdo':'Convivencia',
    'casa_tab_casa':'La casa',
    'casa_donde':'Están en',
    'casa_est_n':'Están con nosotros hasta el {f}. Les quedan {n} noches 🌿',
    'casa_est_1':'Están con nosotros hasta el {f}. Les queda 1 noche 🌿',
    'casa_est_hoy':'Hoy es su último día. ¡Gracias por elegirnos, ojalá vuelvan pronto!',
    'casa_libro_p_sal':'Antes de irse, déjennos una foto y unas palabras de estos días. ¡Nos encantaría guardarlo!',
    'casa_tel':'Nuestro WhatsApp:',
    'casa_vistazo_t':'La casa de un vistazo',
    'casa_at_aloj':'La guía y lo que hay adentro.',
    'casa_at_pile':'Una ducha antes de entrar, siempre.',
    'casa_at_parr':'Es de todos y se puede reservar.',
    'casa_at_tv':'Cómo prenderlo y transmitir.',
    'casa_at_lav':'Sin cargo, para todos.',
    'casa_at_acuerdo':'Lo que pedimos y por qué.',
    'casa_at_casa':'Horarios, qué hay y quién los recibe.',
    'casa_pile_t':'La piscina',
    'casa_pile_p1':'La piscina la limpiamos y la cuidamos todos los días.',
    'casa_pile_p2':'Les cuento: si alguien entra con arena, protector, sal del mar o tierra, eso queda en el agua y sacarlo lleva tiempo. Con un gesto simple entre todos, el agua se mantiene linda mucho más.',
    'casa_pile_1':'Antes de entrar, una ducha en la de afuera. Con unos segundos ya sale la arena, la sal y el protector.',
    'casa_pile_2':'Y esto es importante: la piscina no es para lavarse ni enjuagarse, para eso está la ducha.',
    'casa_pile_3':'Si ven algo raro en el agua, nos avisan y lo resolvemos.',
    'casa_pile_4':'Cada tres noches, sobre todo en temporada, la piscina se cierra un poco antes para la decantación: la suciedad baja al fondo y después la aspiramos. Esa noche van a ver una cuerda con un cartel; mientras esté puesta, no se puede entrar al agua. Reabre a la mañana siguiente, después de aspirarla. Los días pueden variar: el cartel avisa.',
    'casa_pile_gracias':'Gracias por cuidarla, así la disfrutamos todos 😊',
    'casa_parr_t':'El parrillero',
    'casa_parr_p1':'El parrillero es de todos. Si no les molesta compartirlo, lo usan cuando quieran, sin avisar.',
    'casa_parr_p2':'Si lo quieren para ustedes solos (un asado en familia, un cumple), reservan un turno aquí abajo. Se reserva la parrilla con su mesa; la piscina, las hamacas y lo demás siguen siendo de todos.',
    'casa_parr_1':'Antes de prender el fuego, miren aquí abajo que el turno esté libre.',
    'casa_parr_2':'Cuando terminen, apaguen bien el fuego y dejen parrilla, mesa y piso limpios, como les gustaría encontrarlos.',
    'casa_parr_3':'La basura y los restos de comida van a los tachos, y las cenizas sólo cuando estén frías.',
    'casa_parr_4':'A las 23 empieza el silencio, en el parrillero también.',
    'casa_parr_res_t':'Reservar el parrillero',
    'casa_parr_res_p':'Elijan el día y el turno. Lo que ya está reservado aparece tomado. Si quieren cancelar, lo hacen aquí mismo desde este teléfono, o nos escriben.',
    'casa_parr_sinclave':'Para reservar, abran esta página con el QR de su alojamiento.',
    'casa_parr_mediodia':'Mediodía',
    'casa_parr_noche':'Noche',
    'casa_parr_libre':'Libre',
    'casa_parr_ocupado':'Reservado',
    'casa_parr_tuyo':'Para ustedes · tocar para cancelar',
    'casa_parr_suyo':'Reservado por su alojamiento',
    'casa_parr_confirmar':'¿Reservar el parrillero para ustedes el {cuando}?',
    'casa_parr_cancelar_q':'¿Cancelar la reserva del parrillero del {cuando}?',
    'casa_parr_ok':'Listo: el parrillero queda reservado para ustedes el {cuando}. ¡Que lo disfruten!',
    'casa_parr_err':'No se pudo reservar. Puede que alguien lo haya tomado recién o que falte conexión: prueben otro turno o escríbannos.',
    'casa_parr_cancelado':'Reserva cancelada: el turno quedó libre.',
    'casa_parr_tope':'Ya tienen dos turnos reservados. Para otro, escríbannos.',
    'casa_parr_guardando':'Reservando…',
    'casa_tv_t':'El televisor del Patio común',
    'casa_tv_p':'La tele del Patio común es de todos. No hace falta control: se usa con los botones del costado y con el teléfono. Los botones quedaron un poco apretados y cuesta verlos, por eso les dejamos la foto para que los ubiquen. Se llega bien a tocarlos.',
    'casa_tv_1':'Primero, el botón de encendido ⏻/I (abajo, al costado) tiene que estar en encendido.',
    'casa_tv_2':'Aprieten ∧+ o ∨− (las teclas de canal y volumen) un segundito y la tele se prende.',
    'casa_tv_3':'El Chromecast ya está enchufado y en la Wi-Fi de Casa Verde. Conecten el teléfono o la compu a esa misma red, abran YouTube u otra app que deje transmitir y toquen el ícono de transmitir (Cast).',
    'casa_tv_4':'Si no aparece la imagen, vayan apretando AV hasta que salga la pantalla del Chromecast.',
    'casa_tv_5':'Cuando terminen, apáguenla con el botón ⏻/I y déjenla apagada. Cualquier cosa nos avisan.',
    'casa_tv_foto':'El costado de la tele: abajo el botón ⏻/I y arriba las teclas ∧+ y ∨−.',
    'casa_kay_t':'Kayaks y cosas de playa',
    'casa_at_kay':'Entre dos y con cuidado.',
    'casa_kay_p':'En el almacén, al lado del Patio común, están los kayaks, los remos, los chalecos y algunas cosas de playa. Son para que los usen.',
    'casa_kay_1':'Les cuento cómo están: los kayaks cuelgan del techo, atrás van enganchados y la punta apoya en una madera contra la pared.',
    'casa_kay_2':'Para desenganchar atrás usen una silla o pídanle a alguien bien alto.',
    'casa_kay_3':'No los bajen de golpe: lo cargan, lo desenganchan atrás y lo traen hacia ustedes hasta que la punta salga de la madera. Entre dos es facilísimo.',
    'casa_kay_4':'Trátenlos con cariño para que no se golpeen.',
    'casa_kay_5':'Llévense los remos y en el agua usen el chaleco.',
    'casa_kay_foto':'Así están guardados los kayaks, colgados del techo.',
    'casa_r_tv_t':'La TV de la sala, apagada cuando no se usa',
    'casa_r_tv_p':'Es de todos: así la encuentra en orden el que viene, y no gasta de más.'
  },

  /* ─────────────────────────── ENGLISH ───────────────────────── */
  en: {
    consultar:'Enquire', titulo:'Three blocks from the sea, surrounded by green',
    // Precios: lo publicado es de temporada BAJA y hay que decirlo (T11.58).
    'precioRef':'Reference price for these days: it changes with the season, the dates and the number of guests. Ask us for a quote for your stay.',
    'pedirPresu':'Ask for a quote',
    'precioAviso':'The prices shown are for reference only. Every stay is different: ask for a quote for your particular situation on WhatsApp. Pick the place and your dates and we show an estimated price (stay + cleaning).',
    // tarifas-3 (30-nov-2026, Mauro): los precios son de REFERENCIA; se invita a pedir presupuesto y se ofrecen paquetes para grupos.
    'presuNota':'We confirm the final price on WhatsApp.',
    'presuMsj':'Could you send me a quote?',
    'grupoT':'Coming as a group?',
    'grupoP':'We put together packages for larger groups by renting several cabins together, and we take special requests: long stays, big families, gatherings or flexible dates. Tell us what you need and we will prepare a quote.',
    'grupoBtn':'Ask for a package on WhatsApp',
    'grupoMsj':'Hi! We are a group and would like to ask about a package with several cabins. We are __ people, for the dates __.',
    'paxGrupo':'For {n} guests we can put together a package with several cabins: ask for a quote on WhatsApp.',
    bajada:'Cabins and apartments in Canasvieiras, Florianópolis. Pool, barbecue and room for the whole family.',
    c1:'Pool', c2:'Barbecue', c3:'3 blocks from the sea', c4:'Wi-Fi',
    c5:'Laundry', c6:'Private parking', c7:'Near the centrinho', c8:'Kayaks', c9:'Covered patio',
    hero_ver:'See the spaces',
    predio_t:'About Casa Verde Canas',
    predio_p:'A property with several cabins and apartments, three blocks from Canasvieiras beach, in a quiet residential area and seven blocks from the shopping centre. Swimming pool, barbecue, covered terrace with hammocks, a common room with TV and parking, shared by everyone.',
    pie_lugar:'Canasvieiras, Florianópolis — SC, Brasil',
    tCabanas:'Our places', tComunes:'Common areas', tConsulta:'Check availability',
    lCabana:'Place', lIn:'Check-in', lOut:'Check-out', lPax:'Guests',
    elegir:'Choose a place and your dates.', pedir:'Ask for a quote on WhatsApp',
    cargando:'Loading…', pie:'Bookings and enquiries via WhatsApp.', panel:'Team access',
    libre:'Available on those dates', ocupado:'Not available on those dates',
    estimado:'Reference price', limpTxt:'cleaning', extraTxt:'extra guests', minNoches:'On those dates the minimum stay is {n} nights',
    lOcupado:'Taken', lElegido:'Your dates', elegirIn:'Pick your arrival day',
    recuerdos:'Memories from our guests',

    // ── Reviews (T11.47) ──
    // NEVER translate the body of a review: those are someone else's words.
    // These keys are only the labels around them.
    'opi_t':'What past guests say',
    'rec_t':'What we recommend nearby',
    'reco_t':'What we recommend nearby',
    'reco_p':'Places, flavours and treats from friends of ours, made to order.',
    'reco_ver':'See all recommendations',
    'verFicha':'Full details (in Spanish)',
    'opi_p':'Reviews left on Airbnb by people who stayed here. Each listing has its own link so you can check the original.',
    'opi_ver':'Verify on Airbnb',
    'opi_en':'reviews',
    'opi_mas':'See all reviews',
    'opi_menos':'Show less',
    'opi_volver':'Back to home',
    elegirOut:'Now the departure day', chocan:'There are booked days in between. Pick another period.',
    noches:'nights', hasta:'to', pers:'guests', desde:'from', noite:'per night',
    libresTit:'What is free', libreAgora:'Free now', libreHasta:'Free until {d}', libreProx:'Next free date: {d}',
    libreNada:'No free dates in the next 60 days', libreEsas:'Free on those dates', ocupEsas:'Taken on those dates',

    // ── Summary on the front page ──
    'casa_res_t':'How the house works',
    'casa_res_p':'Times, what you will find, and our living-together agreement.',
    'casa_res_c1':'Check-in 2pm · check-out 10am',
    'casa_res_c2':'Quiet hours 11pm to 8am',
    'casa_res_c3':'No smoking indoors',
    'casa_res_c4':'No pets',
    'casa_res_link':'Read it all before you arrive',

    // ── "How the house works" page ──
    'casa_volver':'Back to home',
    'casa_titulo':'How the house works',
    'casa_bajada':'What is worth knowing before you arrive and during your stay: what there is, how we organise ourselves, and the times we expect you.',

    'casa_prop_t':'The property',
    'casa_prop_p1':'There are several apartments on the grounds. Three are rented by the season; the others have permanent tenants. We live here too.',
    'casa_prop_p2':'Each apartment has its own privacy. The outdoor areas are shared by everyone, so there are always people about.',
    'casa_prop_p3':'We are three blocks from Canasvieiras beach, on wooded grounds.',

    'casa_comunes_t':'The shared areas',
    'casa_comunes_p1':'Outside there is the pool, the barbecue, the covered terrace with hammocks, the lounge with a TV, board games, the laundry and the gated parking. They are shared, and they are there to be used.',

    'casa_hay_t':'What you will find',
    'casa_g_propiedad':'On the property, for everyone',
    'casa_lp_1':'Pool',
    'casa_lp_2':'Barbecue',
    'casa_lp_3':'Covered terrace with hammocks',
    'casa_lp_4':'Outdoor dining table',
    'casa_lp_5':'Outdoor shower',
    'casa_lp_6':'Washing machine, free',
    'casa_lp_7':'Clothesline',
    'casa_lp_8':'Gated parking, free',
    'casa_lp_9':'Wi-Fi',
    'casa_lp_10':'TV and board games in the shared lounge',
    'casa_lp_11':'Kayak',

    'casa_g_depto':'In every apartment',
    'casa_ld_1':'Equipped kitchen: fridge, oven, toaster, pots, pans, oil, salt and pepper',
    'casa_ld_2':'Plates, glasses, cups and cutlery',
    'casa_ld_3':'Bed linen',
    'casa_ld_4':'Wardrobe and hangers',
    'casa_ld_5':'Hot water',
    'casa_ld_6':'Fans',

    'casa_varia_t':'What differs from one apartment to another',
    'casa_varia_p':'They are not all the same. Air conditioning, capacity, and whether access is by stairs or at ground level are listed on each apartment.',

    'casa_nohay_t':'What there is not',
    'casa_nohay_1':'No tumble dryer. There is a washing machine and a clothesline.',

    'casa_hor_t':'Times',
    'casa_hor_kin':'Check-in',
    'casa_hor_in':'from 2pm',
    'casa_hor_kout':'Check-out',
    'casa_hor_out':'by 10am',
    'casa_hor_nota':'If you need a different time, write to us: when the apartment is free, it is almost always possible.',

    'casa_recibe_t':'Who welcomes you',
    'casa_recibe_p1':'In high season it is us. Off season Esteban welcomes you; he is co-host of the house.',

    'casa_reglas_t':'Our living-together agreement',
    'casa_reglas_bajada':'We are several families sharing the same grounds, some of them all year round. These are the things we ask for, each with its reason.',

    'casa_r_pax_t':'Each apartment lists its own capacity',
    'casa_r_pax_p':'It is set by the real size of the space. If you are more people, write to us first: sometimes another apartment can take you.',
    'casa_r_puerta_t':'Keep the outer door locked',
    'casa_r_puerta_p':'The property is open to the street and families live here all year.',
    'casa_r_visitas_t':'Registered guests only',
    'casa_r_visitas_p':'If you would like to have someone over, ask us first.',
    'casa_r_ruido_t':'Quiet between 11pm and 8am',
    'casa_r_ruido_p':'People are sleeping a few metres away, and some of them work the next day.',
    'casa_r_fiestas_t':'No parties or events',
    'casa_r_fiestas_p':'The grounds are small: a party in one apartment is heard in all of them.',
    'casa_r_fumar_t':'No smoking indoors',
    'casa_r_fumar_p':'The smell stays in the curtains and mattresses, and the next guest inherits it. Outdoors is fine.',
    'casa_r_ducha_t':'Outdoor shower before the pool and after the beach',
    'casa_r_ducha_p':'Sunscreen ruins the pool water and sand blocks the drains.',
    'casa_r_mascotas_t':'No pets',
    'casa_r_mascotas_p':'With several apartments sharing a yard and a pool, we cannot promise it suits everyone.',
    'casa_r_luces_t':'Lights and fans off when you go out',
    'casa_r_luces_p':'In high season the bill climbs fast.',
    'casa_r_fotos_t':'Commercial photo or video by arrangement only',
    'casa_r_fotos_p':'Personal use, as much as you like.',

    'casa_camaras_t':'Cameras',
    'casa_camaras_p':'There are cameras in two places: the street gate and the parking area. There are no cameras inside the apartments, nor at the pool, nor on the terrace.',

    'casa_largas_t':'Long stays',
    'casa_largas_p':'We take stays of 28 nights or more. Write to us and we will work out a price.',

    'casa_dudas_t':'Any questions?',
    'casa_dudas_p':'Write to us on WhatsApp. We would far rather sort something out before you arrive than after.',
    'casa_version':'In force since August 2026.',
    'casa_bienv_t':'Welcome to Casa Verde Canas',
    'casa_bienv_p':'We are delighted to have you here. Please make yourselves at home: this space is yours while you stay. In the tabs above you will find how everything works: your accommodation, the shared spaces and what we agree on to live well together.',
    'casa_tucab_t':'Your accommodation',
    'casa_guia_t':'Getting the most from your place',
    'casa_inv_t':'What is in your place',
    'casa_inv_p':'This is the list we check on arrival and departure. If something breaks or goes missing, tell us: it happens.',
    'casa_uso_t':'Using what everyone shares',
    'casa_lav_t':'The washing machine',
    'casa_lav_p':'It is in the service area and free for everyone. So that everyone gets a turn:',
    'casa_lav_1':'Always turn the dial to “DESL.” (off), then choose the program again.',
    'casa_lav_2':'We recommend the “Rápido” (quick) program: it takes about 40 minutes.',
    'casa_lav_3':'Please do not leave washed clothes inside: take them out as soon as it finishes so it is free for others.',
    'casa_lav_4':'If you take a laundry basket, please put it back in the area for anyone to use.',
    'casa_lav_foto':'The machine panel: the big dial chooses the program and “DESL.” is off.',
    'casa_comun_t':'Shared spaces',
    'casa_comun_p':'The barbecue, the games room with TV and the hammock area are open to everyone. Please leave everything tidy and cared for when you finish, the way you would like to find it.',
    'casa_ayuda_t':'We are here for you',
    'casa_ayuda_p':'If you have a suggestion, a request, or something does not work as you expected, message us without hesitation: it is no bother at all, it is part of hosting you. Some things in the house are old and can be tricky the first time.',
    'casa_ayuda_btn':'Message us on WhatsApp',
    'casa_libro_t':'The guest book',
    'casa_libro_p':'We would love it if you left us a memory: a photo from these days and a few words. It means a lot to us: it is our guestbook, and it is how the house keeps its story. We review it before publishing it on the site.',
    'casa_libro_btn':'Leave my memory',
    'casa_clave_t':'We could not open the guide for your accommodation',
    'casa_clave_p':'The QR code you scanned is no longer valid (it may have been replaced) or the link was cut off. Please scan the QR at your accommodation again; if it still does not work, message us on WhatsApp and we will sort it out.',
    // la-casa-3 (7-dic-2026): pestañas, la casa de un vistazo, la piscina, el parrillero (y su reserva) y la sala con la TV.
    'casa_tab_inicio':'Welcome',
    'casa_tab_aloj':'Your stay',
    'casa_tab_espacios':'Shared spaces',
    'casa_tab_acuerdo':'House rules',
    'casa_tab_casa':'The house',
    'casa_donde':'You are staying at',
    'casa_est_n':'You are with us until {f}. {n} nights to go 🌿',
    'casa_est_1':'You are with us until {f}. 1 night to go 🌿',
    'casa_est_hoy':'Today is your last day. Thank you for choosing us, come back soon!',
    'casa_libro_p_sal':'Before you go, leave us a photo and a few words about these days. We would love to keep it!',
    'casa_tel':'Our WhatsApp:',
    'casa_vistazo_t':'The house at a glance',
    'casa_at_aloj':'The guide and what is inside.',
    'casa_at_pile':'Always a shower before going in.',
    'casa_at_parr':'Shared, and it can be booked.',
    'casa_at_tv':'How to turn it on and cast.',
    'casa_at_lav':'Free, for everyone.',
    'casa_at_acuerdo':'What we ask and why.',
    'casa_at_casa':'Times, what there is, who welcomes you.',
    'casa_pile_t':'The pool',
    'casa_pile_p1':'The pool is cleaned and looked after every day, with great attention and care.',
    'casa_pile_p2':'But when someone gets in with sand, sunscreen, sea salt or dirt, it stays in the water and has to be removed, and that takes time. If we all keep one simple habit, the water stays clean and lovely for much longer, for everyone.',
    'casa_pile_1':'Before getting in, rinse off at the outdoor shower: a few seconds are enough to wash away sand, salt and sunscreen.',
    'casa_pile_2':'Above all: the pool is not for washing or rinsing off. That is what the shower is for.',
    'casa_pile_3':'If you notice anything odd in the water, let us know and we will sort it out.',
    'casa_pile_4':'Every three nights, especially in high season, the pool closes a little earlier so the water can settle: the dirt sinks to the bottom and we vacuum it out afterwards. That night you will see a rope with a sign; while it is up, please stay out of the water. It reopens the next morning, once it has been vacuumed. The days may vary: the sign will let you know.',
    'casa_pile_gracias':'Thank you for looking after it: clean water belongs to everyone.',
    'casa_parr_t':'The barbecue',
    'casa_parr_p1':'The barbecue area is shared: if you do not mind sharing it, use it whenever you like, no need to ask.',
    'casa_parr_p2':'If you would rather have it to yourselves (a family barbecue, a birthday), you can book a slot below. The booking covers the grill and its table: the rest of the area, the pool and the hammocks are still for everyone.',
    'casa_parr_1':'Before lighting the fire, check below that the slot is not booked.',
    'casa_parr_2':'When you finish, put the fire out properly and leave the grill, the table and the floor clean, the way you would like to find them.',
    'casa_parr_3':'Rubbish and food scraps go in the bins; ashes only once they are cold.',
    'casa_parr_4':'Quiet hours start at 11 pm, at the barbecue too.',
    'casa_parr_res_t':'Book the barbecue',
    'casa_parr_res_p':'Choose the day and the slot. Anything already booked shows as taken. To cancel, do it right here from this phone, or message us.',
    'casa_parr_sinclave':'To book, open this page from the QR code in your accommodation.',
    'casa_parr_mediodia':'Lunch',
    'casa_parr_noche':'Evening',
    'casa_parr_libre':'Free',
    'casa_parr_ocupado':'Booked',
    'casa_parr_tuyo':'Yours · tap to cancel',
    'casa_parr_suyo':'Booked by your accommodation',
    'casa_parr_confirmar':'Book the barbecue for yourselves on {cuando}?',
    'casa_parr_cancelar_q':'Cancel your barbecue booking for {cuando}?',
    'casa_parr_ok':'Done: the barbecue is booked for you on {cuando}. Enjoy!',
    'casa_parr_err':'We could not book it. Someone may have just taken it, or the connection dropped: try another slot or message us.',
    'casa_parr_cancelado':'Booking cancelled: the slot is free again.',
    'casa_parr_tope':'You already have two slots booked. For another one, message us.',
    'casa_parr_guardando':'Booking…',
    'casa_tv_t':'The TV in the common patio',
    'casa_tv_p':'The TV in the common patio is for everyone. No remote needed: use the buttons on its side and your phone. The buttons are in a tight spot on the side of the TV and are not so easy to see: the photo shows where they are. You can reach them.',
    'casa_tv_1':'The ⏻/I power switch (bottom, on the side) must be in the on position.',
    'casa_tv_2':'Press ∧+ or ∨− (the channel and volume keys) for about one second: the TV turns on.',
    'casa_tv_3':'The Chromecast is already plugged in, powered and on the Casa Verde Wi-Fi. Connect your phone or computer to that same network, open YouTube or another app that can cast and tap the Cast icon.',
    'casa_tv_4':'If there is no picture, press AV until you see the Chromecast screen.',
    'casa_tv_5':'When you finish, turn the TV off with the ⏻/I switch and leave it off. If something does not work, ask us.',
    'casa_tv_foto':'The side of the TV: the ⏻/I switch at the bottom, the ∧+ and ∨− keys at the top.',
    'casa_kay_t':'Kayaks and beach gear',
    'casa_at_kay':'Two people, handle with care.',
    'casa_kay_p':'In the storage room next to the common patio you will find the kayaks, paddles, life jackets and some beach items. They are there for guests to use.',
    'casa_kay_1':'The kayaks hang from the ceiling: hooked at the back, with the tip resting on a wooden support against the wall.',
    'casa_kay_2':'To unhook the back end, use a chair or ask someone tall enough.',
    'casa_kay_3':'No need to drop them: hold the kayak, unhook the back and pull it backwards until the tip comes off the wood. With two people it is easy.',
    'casa_kay_4':'Please handle them carefully so they do not get knocked.',
    'casa_kay_5':'Take the paddles and wear a life jacket on the water.',
    'casa_kay_foto':'The storage room: the kayaks hanging from the ceiling.',
    'casa_r_tv_t':'The shared TV, off when not in use',
    'casa_r_tv_p':'It belongs to everyone: this way the next person finds it in order, and it does not waste power.'
  }
};

// Las nueve claves que editaba el viejo FORMULARIO de cabanas.html (retirado el 24-nov-2026:
// todo el texto se edita ahora en el editor visual, que edita cualquier data-t). Se deja la lista
// por si alguna herramienta la quiere; ya no la importa ninguna pantalla.
export const EDITABLES = [
  'titulo', 'bajada', 'c1', 'c2', 'c3',
  'tCabanas', 'tComunes', 'tConsulta', 'pie'
];
