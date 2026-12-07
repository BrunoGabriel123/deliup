type CatalogProduct = {
  name: string;
  description: string;
  priceCents: number;
  featured?: boolean;
};

type CatalogCategory = { name: string; products: CatalogProduct[] };

export type ExtraStore = {
  slug: string;
  name: string;
  ownerEmail: string;
  ownerName: string;
  description: string;
  city: string;
  postalCode: string;
  street: string;
  number: string;
  neighborhood: string;
  phone: string;
  minOrderCents: number;
  prepTimeMinutes: number;
  feeCents: number;
  etaMinutes: number;
  categories: CatalogCategory[];
};

function item(name: string, description: string, priceCents: number, featured = false): CatalogProduct {
  return { name, description, priceCents, ...(featured ? { featured: true } : {}) };
}

function menu(groups: Array<[string, CatalogProduct[]]>): CatalogCategory[] {
  return groups.map(([name, products]) => ({ name, products }));
}

function store(input: Omit<ExtraStore, 'city' | 'ownerEmail' | 'categories'> & { ownerName: string; categories: CatalogCategory[] }): ExtraStore {
  return {
    ...input,
    city: 'São Paulo',
    ownerEmail: `dono@${input.slug}.test`,
  };
}

export const MENU_ADDITIONS: Record<string, CatalogCategory[]> = {
  'padaria-do-bairro': menu([
    [
      'Forno',
      [
        item('Pão francês quente', 'Unidade saída do forno, casca crocante.', 400),
        item('Croissant de manteiga', 'Folhado amanteigado, assado na hora.', 900),
        item('Sanduíche natural', 'Pão integral, frango, cenoura e cream cheese.', 1600),
      ],
    ],
    [
      'Doces da casa',
      [
        item('Brigadeiro', 'Unidade de brigadeiro de colher.', 500),
        item('Brownie de chocolate', 'Brownie úmido com nozes.', 1200),
        item('Bolo de cenoura', 'Fatia com cobertura de chocolate.', 1100),
      ],
    ],
  ]),
  'pizzaria-da-esquina': menu([
    [
      'Mais pizzas',
      [
        item('Pizza de frango com catupiry', 'Frango desfiado e catupiry.', 5000),
        item('Pizza de calabresa especial', 'Calabresa, cebola e azeitona.', 4900),
      ],
    ],
    [
      'Acompanhamentos',
      [
        item('Batata frita da pizzaria', 'Porção crocante.', 1800),
        item('Refrigerante 2 litros', 'Garrafa de 2 litros.', 1400),
        item('Brownie com sorvete', 'Brownie quente e bola de sorvete.', 1900),
      ],
    ],
  ]),
  'hamburgueria-do-largo': menu([
    [
      'Burgers da casa',
      [
        item('Hambúrguer bacon', 'Blend, cheddar, bacon e maionese.', 3600),
        item('Smash cheddar', 'Blend smash com muito cheddar.', 3400),
        item('Sanduíche de frango', 'Frango grelhado, alface e maionese.', 2800),
      ],
    ],
    [
      'Acompanhamentos',
      [
        item('Batata frita', 'Porção média com sal.', 1400),
        item('Onion rings', 'Anéis de cebola empanados.', 1600),
        item('Refrigerante lata', 'Lata de 350 ml.', 700),
        item('Milk-shake de chocolate', 'Shake cremoso de chocolate.', 1700),
      ],
    ],
  ]),
  'sushi-da-vila': menu([
    [
      'À la carte',
      [
        item('Sushi salmão', 'Duas peças de niguiri de salmão.', 1800),
        item('Temaki atum', 'Atum, pepino e gergelim.', 2600),
        item('Combinado 30 peças', 'Salmão, atum e uramaki.', 9800),
        item('Yakisoba de legumes', 'Macarrão com legumes salteados.', 3200),
      ],
    ],
    [
      'Bebidas',
      [
        item('Refrigerante lata', 'Lata de 350 ml.', 700),
        item('Suco de laranja', 'Suco natural, 300 ml.', 1100),
      ],
    ],
  ]),
  'acai-da-praca': menu([
    [
      'Tigelas especiais',
      [
        item('Açaí 700 ml', 'Açaí, banana, morango e granola.', 2800),
        item('Açaí com paçoca', 'Açaí, paçoca e leite em pó.', 2400),
        item('Açaí com nutella', 'Açaí, creme de avelã e morango.', 2600),
        item('Tigela de cupuaçu', 'Cupuaçu, granola e banana.', 2300),
      ],
    ],
    [
      'Bebidas e doces',
      [
        item('Suco de maracujá', 'Suco natural, 400 ml.', 1000),
        item('Vitamina de morango', 'Morango, leite e mel.', 1400),
        item('Brownie', 'Brownie de chocolate para acompanhar.', 900),
        item('Brigadeiro', 'Dois brigadeiros.', 700),
      ],
    ],
  ]),
  'cantina-da-nona': menu([
    [
      'Massas da casa',
      [
        item('Espaguete ao sugo', 'Massa com molho de tomate e manjericão.', 3200),
        item('Lasanha de queijo', 'Lasanha com molho branco e mussarela.', 4000),
        item('Nhoque de ricota', 'Nhoque leve com manteiga e sálvia.', 3600),
      ],
    ],
    [
      'Para acompanhar',
      [
        item('Salada da nona', 'Folhas, tomate e azeite.', 1800),
        item('Refrigerante lata', 'Lata de 350 ml.', 700),
        item('Suco de uva', 'Suco integral, 300 ml.', 1200),
      ],
    ],
  ]),
};

export const EXTRA_SHOWCASE: ExtraStore[] = [
  store({
    slug: 'churrascaria-do-mercado',
    name: 'Churrascaria do Mercado',
    ownerName: 'Roberto Carneiro',
    description: 'Picanha, costela e espetinhos no carvão.',
    postalCode: '01001000',
    street: 'Rua Direita',
    number: '120',
    neighborhood: 'Sé',
    phone: '1131110001',
    minOrderCents: 3500,
    prepTimeMinutes: 25,
    feeCents: 900,
    etaMinutes: 45,
    categories: menu([
      [
        'Carnes',
        [
          item('Picanha fatiada', 'Picanha no ponto, farofa e vinagrete.', 6900, true),
          item('Churrasco misto', 'Picanha, linguiça e frango.', 7400),
          item('Espetinho de carne', 'Dois espetos de alcatra.', 2800),
          item('Costela assada', 'Costela de panela desfiando.', 7200),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Arroz e feijão', 'Porção da casa.', 1200),
          item('Vinagrete', 'Tomate, cebola e pimentão.', 600),
          item('Mandioca frita', 'Porção crocante.', 1600),
          item('Salada verde', 'Alface, tomate e pepino.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural, 400 ml.', 1100),
          item('Água com gás', 'Garrafa de 500 ml.', 600),
          item('Café coado', 'Xícara pequena.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'feijoada-da-se',
    name: 'Feijoada da Sé',
    ownerName: 'Dona Cida',
    description: 'Feijoada completa de quarta a sábado, com laranja e farofa.',
    postalCode: '01020000',
    street: 'Rua XV de Novembro',
    number: '240',
    neighborhood: 'Centro',
    phone: '1131110002',
    minOrderCents: 3000,
    prepTimeMinutes: 20,
    feeCents: 800,
    etaMinutes: 40,
    categories: menu([
      [
        'Pratos',
        [
          item('Feijoada completa', 'Feijão preto, carnes, arroz, farofa e laranja.', 4800, true),
          item('Feijoada light', 'Feijão com costela e linguiça.', 4200),
          item('Arroz e feijão', 'Prato feito com bife acebolado.', 2800),
          item('Picanha acebolada', 'Picanha fatiada com cebola.', 5200),
        ],
      ],
      [
        'Porções',
        [
          item('Torresmo', 'Torresmo crocante.', 1800),
          item('Couve refogada', 'Couve com alho.', 900),
          item('Farofa da casa', 'Farofa de bacon.', 800),
          item('Laranja', 'Tigela de laranja.', 400),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Copo de 300 ml.', 900),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Café coado', 'Xícara.', 400),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'tacos-do-centro',
    name: 'Tacos do Centro',
    ownerName: 'Miguel Herrera',
    description: 'Tacos, nachos e burritos com salsa da casa.',
    postalCode: '01226010',
    street: 'Rua Santa Ifigênia',
    number: '88',
    neighborhood: 'Santa Ifigênia',
    phone: '1131110003',
    minOrderCents: 2000,
    prepTimeMinutes: 15,
    feeCents: 700,
    etaMinutes: 30,
    categories: menu([
      [
        'Tacos',
        [
          item('Taco de carne', 'Três tacos de carne moída e salsa.', 3200, true),
          item('Taco de frango', 'Frango desfiado, coentro e limão.', 3000),
          item('Nachos com queijo', 'Nachos, cheddar e pimenta.', 2800),
          item('Burrito de carne', 'Tortilha, arroz, feijão e carne.', 3600),
        ],
      ],
      [
        'Extras',
        [
          item('Guacamole', 'Abacate, limão e tomate.', 1400),
          item('Batata frita', 'Porção com páprica.', 1500),
          item('Salada mexicana', 'Milho, feijão e alface.', 1600),
          item('Arroz mexicano', 'Arroz com tomate e cominho.', 1200),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Água de coco', 'Garrafa de 300 ml.', 900),
          item('Café coado', 'Xícara.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'ramen-da-liberdade',
    name: 'Ramen da Liberdade',
    ownerName: 'Yuki Tanaka',
    description: 'Caldo de ramen, yakisoba e guioza.',
    postalCode: '01502001',
    street: 'Rua Galvão Bueno',
    number: '40',
    neighborhood: 'Liberdade',
    phone: '1131110004',
    minOrderCents: 2800,
    prepTimeMinutes: 20,
    feeCents: 800,
    etaMinutes: 40,
    categories: menu([
      [
        'Quentes',
        [
          item('Ramen shoyu', 'Caldo de soja, chashu e ovo.', 4200, true),
          item('Yakisoba de carne', 'Macarrão salteado com carne e legumes.', 3600),
          item('Yakisoba de frango', 'Frango, repolho e molho agridoce.', 3400),
          item('Lámen picante', 'Caldo apimentado com óleo de gergelim.', 4400),
        ],
      ],
      [
        'Entradas',
        [
          item('Guioza', 'Seis unidades de carne.', 2200),
          item('Salada de pepino', 'Pepino, gergelim e shoyu.', 1200),
          item('Edamame', 'Vagem cozida no vapor.', 1400),
          item('Sunomono', 'Salada agridoce.', 1500),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Chá gelado', 'Chá de limão, 400 ml.', 800),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'curry-da-paulista',
    name: 'Curry da Paulista',
    ownerName: 'Priya Nair',
    description: 'Curry de frango, tikka masala e naan.',
    postalCode: '01311000',
    street: 'Alameda Santos',
    number: '210',
    neighborhood: 'Cerqueira César',
    phone: '1131110005',
    minOrderCents: 2500,
    prepTimeMinutes: 25,
    feeCents: 900,
    etaMinutes: 40,
    categories: menu([
      [
        'Curries',
        [
          item('Curry de frango', 'Frango ao curry com arroz.', 4200, true),
          item('Tikka masala', 'Frango tikka em molho de tomate.', 4600),
          item('Curry de legumes', 'Legumes e grão-de-bico.', 3600),
          item('Arroz basmati', 'Porção de arroz perfumado.', 1200),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Naan de alho', 'Pão indiano na chapa.', 900),
          item('Salada de pepino', 'Raita de pepino e iogurte.', 1100),
          item('Batata ao curry', 'Batata com especiarias.', 1600),
          item('Pão naan simples', 'Naan amanteigado.', 800),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Chá gelado', 'Chá com limão.', 800),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'creperia-do-largo',
    name: 'Creperia do Largo',
    ownerName: 'Camille Duarte',
    description: 'Crepes doces e salgados na chapa.',
    postalCode: '01310100',
    street: 'Rua Augusta',
    number: '900',
    neighborhood: 'Consolação',
    phone: '1131110006',
    minOrderCents: 1500,
    prepTimeMinutes: 15,
    feeCents: 600,
    etaMinutes: 30,
    categories: menu([
      [
        'Salgados',
        [
          item('Crepe de queijo', 'Queijo, presunto e orégano.', 2200, true),
          item('Crepe de frango', 'Frango desfiado e catupiry.', 2400),
          item('Crepe de carne', 'Carne moída e queijo.', 2500),
          item('Crepe de espinafre', 'Espinafre, ricota e nozes.', 2300),
        ],
      ],
      [
        'Doces',
        [
          item('Crepe de chocolate', 'Chocolate meio amargo e banana.', 2000),
          item('Crepe de doce de leite', 'Doce de leite e coco.', 1900),
          item('Crepe de morango', 'Morango e chantilly.', 2100),
          item('Brownie', 'Brownie de chocolate.', 1200),
        ],
      ],
      [
        'Bebidas',
        [
          item('Café coado', 'Xícara.', 500),
          item('Suco de laranja', 'Suco natural.', 900),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Milk-shake de chocolate', 'Shake de 300 ml.', 1500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'waffles-da-praca',
    name: 'Waffles da Praça',
    ownerName: 'Helena Waffle',
    description: 'Waffles belgas, frutas e sorvete.',
    postalCode: '01415000',
    street: 'Rua Haddock Lobo',
    number: '300',
    neighborhood: 'Cerqueira César',
    phone: '1131110007',
    minOrderCents: 1800,
    prepTimeMinutes: 12,
    feeCents: 600,
    etaMinutes: 25,
    categories: menu([
      [
        'Waffles',
        [
          item('Waffle de frutas', 'Waffle, morango, banana e mel.', 2400, true),
          item('Waffle de chocolate', 'Calda de chocolate e raspas.', 2300),
          item('Waffle com sorvete', 'Waffle quente e bola de sorvete.', 2600),
          item('Waffle de doce de leite', 'Doce de leite e banana.', 2200),
        ],
      ],
      [
        'Doces',
        [
          item('Brownie', 'Brownie úmido.', 1100),
          item('Brigadeiro', 'Dois brigadeiros.', 700),
          item('Donut de chocolate', 'Donut com cobertura.', 900),
          item('Bolo de chocolate', 'Fatia de bolo.', 1200),
        ],
      ],
      [
        'Bebidas',
        [
          item('Café coado', 'Xícara.', 500),
          item('Suco de laranja', 'Suco natural.', 900),
          item('Milk-shake de chocolate', 'Shake cremoso.', 1600),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'pastelaria-da-feira',
    name: 'Pastelaria da Feira',
    ownerName: 'Seu Joaquim',
    description: 'Pastel de feira, caldo de cana e caldo de feijão.',
    postalCode: '02012000',
    street: 'Avenida Cruzeiro do Sul',
    number: '1100',
    neighborhood: 'Santana',
    phone: '1131110008',
    minOrderCents: 1200,
    prepTimeMinutes: 15,
    feeCents: 500,
    etaMinutes: 30,
    categories: menu([
      [
        'Pastéis',
        [
          item('Pastel de carne', 'Pastel grande de carne moída.', 1400, true),
          item('Pastel de queijo', 'Queijo mussarela derretido.', 1300),
          item('Pastel de frango', 'Frango com catupiry.', 1500),
          item('Pastel de pizza', 'Mussarela, tomate e orégano.', 1500),
        ],
      ],
      [
        'Salgados',
        [
          item('Coxinha', 'Coxinha de frango.', 900),
          item('Pão de queijo', 'Quatro unidades.', 1000),
          item('Esfiha de carne', 'Esfiha aberta de carne.', 800),
          item('Kibe frito', 'Dois kibes.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Copo de 400 ml.', 800),
          item('Refrigerante lata', 'Lata de 350 ml.', 600),
          item('Café coado', 'Xícara.', 400),
          item('Água mineral', 'Garrafa de 500 ml.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'sorveteria-gelato',
    name: 'Sorveteria Gelato',
    ownerName: 'Giulia Ferri',
    description: 'Sorvete artesanal, açaí e milk-shake.',
    postalCode: '04037000',
    street: 'Rua Domingos de Morais',
    number: '1500',
    neighborhood: 'Vila Mariana',
    phone: '1131110009',
    minOrderCents: 1500,
    prepTimeMinutes: 10,
    feeCents: 500,
    etaMinutes: 25,
    categories: menu([
      [
        'Gelatos',
        [
          item('Sorvete de chocolate', 'Duas bolas.', 1400, true),
          item('Sorvete de morango', 'Duas bolas.', 1400),
          item('Sorvete de creme', 'Duas bolas com calda.', 1500),
          item('Açaí 500 ml', 'Açaí com granola e banana.', 2200),
        ],
      ],
      [
        'Copos',
        [
          item('Milk-shake de chocolate', 'Shake de 400 ml.', 1600),
          item('Brownie com sorvete', 'Brownie quente e sorvete.', 1900),
          item('Waffle com sorvete', 'Waffle e uma bola.', 2100),
          item('Brigadeiro', 'Brigadeiro de colher.', 600),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 900),
          item('Café coado', 'Xícara.', 500),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'cafe-da-consolacao',
    name: 'Café da Consolação',
    ownerName: 'Rita Campos',
    description: 'Café coado, croissant e bolo de padaria.',
    postalCode: '01302001',
    street: 'Rua da Consolação',
    number: '2400',
    neighborhood: 'Consolação',
    phone: '1131110010',
    minOrderCents: 0,
    prepTimeMinutes: 10,
    feeCents: 400,
    etaMinutes: 20,
    categories: menu([
      [
        'Café',
        [
          item('Café coado', 'Café passado na hora.', 500, true),
          item('Café com leite', 'Caneca grande.', 800),
          item('Cappuccino', 'Café, leite vaporizado e canela.', 1100),
          item('Chocolate quente', 'Chocolate meio amargo.', 1200),
        ],
      ],
      [
        'Para comer',
        [
          item('Croissant de manteiga', 'Folhado amanteigado.', 900),
          item('Pão na chapa', 'Pão francês com manteiga.', 700),
          item('Bolo de cenoura', 'Fatia com cobertura.', 1100),
          item('Pão de queijo', 'Três unidades.', 900),
        ],
      ],
      [
        'Doces',
        [
          item('Brigadeiro', 'Dois brigadeiros.', 700),
          item('Brownie', 'Brownie de chocolate.', 1100),
          item('Donut de chocolate', 'Donut com cobertura.', 900),
          item('Sonho', 'Sonho com creme.', 800),
        ],
      ],
    ]),
  }),
  store({
    slug: 'salada-verde',
    name: 'Salada Verde',
    ownerName: 'Marina Folha',
    description: 'Saladas montadas, wraps e sucos.',
    postalCode: '05422000',
    street: 'Rua dos Pinheiros',
    number: '500',
    neighborhood: 'Pinheiros',
    phone: '1131110011',
    minOrderCents: 2000,
    prepTimeMinutes: 15,
    feeCents: 700,
    etaMinutes: 30,
    categories: menu([
      [
        'Saladas',
        [
          item('Salada caesar', 'Alface, frango, parmesão e croutons.', 3200, true),
          item('Salada verde', 'Folhas, tomate, pepino e azeite.', 2400),
          item('Salada de grãos', 'Grão-de-bico, quinoa e legumes.', 2800),
          item('Salada de atum', 'Atum, folhas e milho.', 3000),
        ],
      ],
      [
        'Pratos leves',
        [
          item('Sanduíche natural', 'Pão integral e frango.', 1800),
          item('Sopa de legumes', 'Sopa do dia.', 1600),
          item('Wrap de frango', 'Frango grelhado e salada.', 2200),
          item('Suco verde', 'Couve, limão e maçã.', 1200),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Água de coco', 'Garrafa de 300 ml.', 900),
          item('Café coado', 'Xícara.', 500),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'frango-crocante',
    name: 'Frango Crocante',
    ownerName: 'Paulo Frango',
    description: 'Frango frito crocante, batata e molhos.',
    postalCode: '05001000',
    street: 'Rua Guaicurus',
    number: '700',
    neighborhood: 'Lapa',
    phone: '1131110012',
    minOrderCents: 2200,
    prepTimeMinutes: 20,
    feeCents: 800,
    etaMinutes: 35,
    categories: menu([
      [
        'Frango',
        [
          item('Frango frito crocante', 'Quatro pedaços empanados.', 3600, true),
          item('Balde de frango', 'Oito pedaços e molho.', 6200),
          item('Sanduíche de frango', 'Filé crocante, alface e maionese.', 2400),
          item('Frango grelhado', 'Peito grelhado e salada.', 2800),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Batata frita', 'Porção grande.', 1600),
          item('Onion rings', 'Anéis crocantes.', 1500),
          item('Salada de repolho', 'Coleslaw da casa.', 800),
          item('Arroz e feijão', 'Acompanhamento simples.', 1000),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural.', 900),
          item('Milk-shake de chocolate', 'Shake de 300 ml.', 1500),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'marmita-do-dia',
    name: 'Marmita do Dia',
    ownerName: 'Célia Marmita',
    description: 'Arroz, feijão, carne e salada no peso da casa.',
    postalCode: '03102000',
    street: 'Rua da Mooca',
    number: '900',
    neighborhood: 'Mooca',
    phone: '1131110013',
    minOrderCents: 1800,
    prepTimeMinutes: 15,
    feeCents: 600,
    etaMinutes: 30,
    categories: menu([
      [
        'Marmitas',
        [
          item('Arroz, feijão e bife', 'Marmita média com salada.', 2400, true),
          item('Arroz e feijão com frango', 'Frango grelhado e legumes.', 2300),
          item('Feijoada individual', 'Feijoada, arroz e farofa.', 2800),
          item('Picanha com arroz', 'Picanha fatiada e arroz.', 3600),
        ],
      ],
      [
        'Extras',
        [
          item('Ovo frito', 'Dois ovos.', 500),
          item('Salada verde', 'Porção de folhas.', 700),
          item('Farofa', 'Farofa de alho.', 400),
          item('Batata frita', 'Porção pequena.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 800),
          item('Refrigerante lata', 'Lata de 350 ml.', 600),
          item('Café coado', 'Xícara.', 400),
          item('Água mineral', 'Garrafa de 500 ml.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'shawarma-da-augusta',
    name: 'Shawarma da Augusta',
    ownerName: 'Omar Haddad',
    description: 'Shawarma, esfiha e kibe assados na hora.',
    postalCode: '01305000',
    street: 'Rua Augusta',
    number: '1500',
    neighborhood: 'Consolação',
    phone: '1131110014',
    minOrderCents: 1800,
    prepTimeMinutes: 15,
    feeCents: 700,
    etaMinutes: 30,
    categories: menu([
      [
        'Pratos',
        [
          item('Shawarma de carne', 'Pão sírio, carne e molho de alho.', 2800, true),
          item('Shawarma de frango', 'Frango, pepino e tahine.', 2600),
          item('Esfiha de carne', 'Quatro esfihas abertas.', 2200),
          item('Kibe assado', 'Três kibes com hortelã.', 2000),
        ],
      ],
      [
        'Porções',
        [
          item('Falafel', 'Quatro bolinhos e tahine.', 1800),
          item('Homus', 'Pasta de grão-de-bico e pão.', 1600),
          item('Salada árabe', 'Tomate, pepino e azeite.', 1400),
          item('Batata frita', 'Porção com páprica.', 1400),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 900),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
          item('Café coado', 'Xícara.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'doceria-do-brigadeiro',
    name: 'Doceria do Brigadeiro',
    ownerName: 'Lívia Doce',
    description: 'Brigadeiro, brownie e bolo de festa em fatia.',
    postalCode: '04101000',
    street: 'Avenida Jabaquara',
    number: '300',
    neighborhood: 'Saúde',
    phone: '1131110015',
    minOrderCents: 1500,
    prepTimeMinutes: 15,
    feeCents: 600,
    etaMinutes: 30,
    categories: menu([
      [
        'Doces',
        [
          item('Brigadeiro de colher', 'Pote de 200 g.', 1600, true),
          item('Caixa de brigadeiros', 'Seis unidades.', 2200),
          item('Brownie de chocolate', 'Quatro quadrados.', 1800),
          item('Bolo de chocolate', 'Fatia generosa.', 1400),
        ],
      ],
      [
        'Para acompanhar',
        [
          item('Donut de chocolate', 'Donut com cobertura.', 900),
          item('Croissant de chocolate', 'Croissant recheado.', 1200),
          item('Sorvete de chocolate', 'Uma bola.', 800),
          item('Waffle de chocolate', 'Waffle com calda.', 1900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Café coado', 'Xícara.', 500),
          item('Chocolate quente', 'Caneca.', 1200),
          item('Milk-shake de chocolate', 'Shake de 300 ml.', 1600),
          item('Suco de laranja', 'Suco natural.', 900),
        ],
      ],
    ]),
  }),
  store({
    slug: 'donuts-da-cidade',
    name: 'Donuts da Cidade',
    ownerName: 'Caio Donut',
    description: 'Donuts recheados, café e milk-shake.',
    postalCode: '04543011',
    street: 'Rua Joaquim Floriano',
    number: '400',
    neighborhood: 'Itaim Bibi',
    phone: '1131110016',
    minOrderCents: 1200,
    prepTimeMinutes: 10,
    feeCents: 700,
    etaMinutes: 25,
    categories: menu([
      [
        'Donuts',
        [
          item('Donut de chocolate', 'Cobertura de chocolate.', 900, true),
          item('Donut de doce de leite', 'Recheio de doce de leite.', 1000),
          item('Donut de morango', 'Cobertura rosa e granulado.', 1000),
          item('Caixa com seis donuts', 'Sortidos da casa.', 4800),
        ],
      ],
      [
        'Doces',
        [
          item('Brownie', 'Brownie úmido.', 1100),
          item('Brigadeiro', 'Dois brigadeiros.', 700),
          item('Croissant de manteiga', 'Folhado simples.', 900),
          item('Bolo de cenoura', 'Fatia com cobertura.', 1100),
        ],
      ],
      [
        'Bebidas',
        [
          item('Café coado', 'Xícara.', 500),
          item('Milk-shake de chocolate', 'Shake de 300 ml.', 1500),
          item('Suco de laranja', 'Suco natural.', 900),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
        ],
      ],
    ]),
  }),
  store({
    slug: 'sopa-e-caldo',
    name: 'Sopa e Caldo',
    ownerName: 'Teresa Caldo',
    description: 'Sopas, caldos e pão quente.',
    postalCode: '03015000',
    street: 'Rua do Gasômetro',
    number: '200',
    neighborhood: 'Brás',
    phone: '1131110017',
    minOrderCents: 1500,
    prepTimeMinutes: 15,
    feeCents: 600,
    etaMinutes: 30,
    categories: menu([
      [
        'Sopas',
        [
          item('Sopa de legumes', 'Legumes da estação.', 1800, true),
          item('Sopa de tomate', 'Tomate, manjericão e croutons.', 1700),
          item('Caldo de feijão', 'Feijão, bacon e cheiro-verde.', 1600),
          item('Caldo verde', 'Couve, batata e linguiça.', 1900),
        ],
      ],
      [
        'Para acompanhar',
        [
          item('Pão francês', 'Dois pães.', 400),
          item('Sanduíche de queijo', 'Pão e queijo na chapa.', 1200),
          item('Salada verde', 'Folhas e tomate.', 900),
          item('Torrada', 'Quatro torradas.', 500),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 900),
          item('Café coado', 'Xícara.', 400),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'falafel-do-bairro',
    name: 'Falafel do Bairro',
    ownerName: 'Leila Mansur',
    description: 'Falafel, homus e pão sírio.',
    postalCode: '05407002',
    street: 'Rua Teodoro Sampaio',
    number: '800',
    neighborhood: 'Pinheiros',
    phone: '1131110018',
    minOrderCents: 1600,
    prepTimeMinutes: 15,
    feeCents: 700,
    etaMinutes: 30,
    categories: menu([
      [
        'Pratos',
        [
          item('Falafel no pão', 'Pão sírio, falafel, salada e tahine.', 2400, true),
          item('Prato de falafel', 'Seis bolinhos, homus e salada.', 2800),
          item('Shawarma vegetariano', 'Falafel, berinjela e molho.', 2600),
          item('Esfiha de queijo', 'Quatro esfihas.', 1800),
        ],
      ],
      [
        'Pastas',
        [
          item('Homus', 'Grão-de-bico e azeite.', 1400),
          item('Salada árabe', 'Tomate, pepino e hortelã.', 1200),
          item('Batata frita', 'Porção com páprica.', 1300),
          item('Pão sírio', 'Duas unidades.', 600),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 900),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
          item('Café coado', 'Xícara.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'camarao-na-brasa',
    name: 'Camarão na Brasa',
    ownerName: 'Neto Mar',
    description: 'Camarão grelhado, peixe e arroz de alho.',
    postalCode: '05508000',
    street: 'Avenida Vital Brasil',
    number: '1200',
    neighborhood: 'Butantã',
    phone: '1131110019',
    minOrderCents: 3500,
    prepTimeMinutes: 25,
    feeCents: 1100,
    etaMinutes: 45,
    categories: menu([
      [
        'Pratos',
        [
          item('Camarão grelhado', 'Camarão, arroz e legumes.', 6200, true),
          item('Camarão ao alho', 'Camarão salteado e pão.', 5800),
          item('Peixe grelhado', 'Filé, arroz e salada.', 4800),
          item('Moqueca de camarão', 'Camarão no leite de coco.', 6800),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Arroz de alho', 'Porção.', 1000),
          item('Salada verde', 'Folhas e tomate.', 900),
          item('Batata frita', 'Porção.', 1400),
          item('Pão francês', 'Para o molho.', 400),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Água de coco', 'Garrafa de 300 ml.', 900),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'pizzaria-do-itaim',
    name: 'Pizzaria do Itaim',
    ownerName: 'Bruno Forno',
    description: 'Pizza napolitana de massa alta e borda recheada.',
    postalCode: '04547000',
    street: 'Rua Clodomiro Amazonas',
    number: '600',
    neighborhood: 'Itaim Bibi',
    phone: '1131110020',
    minOrderCents: 2500,
    prepTimeMinutes: 30,
    feeCents: 900,
    etaMinutes: 45,
    categories: menu([
      [
        'Pizzas',
        [
          item('Pizza margherita', 'Tomate, mussarela de búfala e manjericão.', 5200, true),
          item('Pizza calabresa', 'Calabresa e cebola.', 4900),
          item('Pizza de frango', 'Frango e catupiry.', 5100),
          item('Pizza portuguesa', 'Presunto, ovo e ervilha.', 5400),
        ],
      ],
      [
        'Entradas',
        [
          item('Pão de alho', 'Quatro fatias.', 1600),
          item('Batata frita', 'Porção.', 1500),
          item('Salada verde', 'Folhas e tomate.', 1200),
          item('Bruschetta', 'Pão, tomate e manjericão.', 1400),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de uva', 'Suco integral.', 1200),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
          item('Café coado', 'Xícara.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'burger-da-vila',
    name: 'Burger da Vila',
    ownerName: 'Diego Smash',
    description: 'Smash burger, cheddar e batata.',
    postalCode: '04094050',
    street: 'Rua Vergueiro',
    number: '3000',
    neighborhood: 'Vila Mariana',
    phone: '1131110021',
    minOrderCents: 2000,
    prepTimeMinutes: 18,
    feeCents: 800,
    etaMinutes: 35,
    categories: menu([
      [
        'Burgers',
        [
          item('Smash clássico', 'Blend, queijo e pão brioche.', 2900, true),
          item('Hambúrguer duplo', 'Dois blends e cheddar.', 3800),
          item('Hambúrguer de frango', 'Frango empanado e maionese.', 2700),
          item('Sanduíche vegetariano', 'Grão-de-bico e salada.', 2500),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Batata frita', 'Porção média.', 1400),
          item('Batata com cheddar', 'Batata e cheddar derretido.', 1800),
          item('Onion rings', 'Anéis empanados.', 1500),
          item('Salada verde', 'Folhas e tomate.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Milk-shake de chocolate', 'Shake de 400 ml.', 1600),
          item('Suco de laranja', 'Suco natural.', 900),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'sushi-da-liberdade',
    name: 'Sushi da Liberdade',
    ownerName: 'Haru Sato',
    description: 'Combinados, temaki e sashimi.',
    postalCode: '01503001',
    street: 'Rua dos Estudantes',
    number: '50',
    neighborhood: 'Liberdade',
    phone: '1131110022',
    minOrderCents: 3500,
    prepTimeMinutes: 30,
    feeCents: 1000,
    etaMinutes: 45,
    categories: menu([
      [
        'Sushi',
        [
          item('Combinado 20 peças', 'Salmão, atum e hot.', 7200, true),
          item('Temaki salmão', 'Salmão e cream cheese.', 2600),
          item('Sushi de atum', 'Quatro niguiris.', 2400),
          item('Sashimi de salmão', 'Oito fatias.', 4200),
        ],
      ],
      [
        'Quentes',
        [
          item('Yakisoba', 'Macarrão, legumes e frango.', 3400),
          item('Guioza', 'Seis unidades.', 2100),
          item('Hot roll', 'Oito peças empanadas.', 2800),
          item('Missoshiro', 'Sopa de missô.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural.', 1000),
          item('Chá gelado', 'Chá de limão.', 800),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'acai-do-ibirapuera',
    name: 'Açaí do Ibirapuera',
    ownerName: 'Kaio Açaí',
    description: 'Açaí batido na hora, frutas e cremes.',
    postalCode: '04094000',
    street: 'Rua Domingos de Morais',
    number: '2200',
    neighborhood: 'Vila Mariana',
    phone: '1131110023',
    minOrderCents: 1500,
    prepTimeMinutes: 10,
    feeCents: 500,
    etaMinutes: 25,
    categories: menu([
      [
        'Açaí',
        [
          item('Açaí 300 ml', 'Açaí, granola e banana.', 1600, true),
          item('Açaí 500 ml', 'Açaí, morango e leite ninho.', 2200),
          item('Açaí 700 ml', 'Açaí, paçoca e nutella.', 2800),
          item('Açaí com frutas', 'Banana, morango e kiwi.', 2500),
        ],
      ],
      [
        'Cremes',
        [
          item('Vitamina de banana', 'Banana, leite e aveia.', 1400),
          item('Vitamina de morango', 'Morango e leite.', 1500),
          item('Sorvete de açaí', 'Duas bolas.', 1200),
          item('Brownie', 'Para acompanhar o açaí.', 900),
        ],
      ],
      [
        'Bebidas',
        [
          item('Suco de laranja', 'Suco natural.', 900),
          item('Água de coco', 'Garrafa de 300 ml.', 800),
          item('Suco de maracujá', 'Suco natural.', 1000),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'cantina-do-bras',
    name: 'Cantina do Brás',
    ownerName: 'Marco Rossi',
    description: 'Espaguete, lasanha e nhoque.',
    postalCode: '03031000',
    street: 'Rua Silva Teles',
    number: '400',
    neighborhood: 'Brás',
    phone: '1131110024',
    minOrderCents: 2500,
    prepTimeMinutes: 25,
    feeCents: 700,
    etaMinutes: 40,
    categories: menu([
      [
        'Massas',
        [
          item('Espaguete à bolonhesa', 'Molho de tomate e carne.', 3400, true),
          item('Espaguete ao sugo', 'Molho de tomate e manjericão.', 3000),
          item('Lasanha bolonhesa', 'Camadas de massa e queijo.', 4200),
          item('Nhoque ao sugo', 'Nhoque de batata.', 3200),
        ],
      ],
      [
        'Entradas',
        [
          item('Bruschetta', 'Pão, tomate e azeite.', 1400),
          item('Salada verde', 'Folhas e parmesão.', 1500),
          item('Pão de alho', 'Quatro fatias.', 1200),
          item('Sopa de tomate', 'Com manjericão.', 1400),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de uva', 'Suco integral.', 1100),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
          item('Café coado', 'Xícara.', 400),
        ],
      ],
    ]),
  }),
  store({
    slug: 'coxinha-da-praca',
    name: 'Coxinha da Praça',
    ownerName: 'Vera Salgado',
    description: 'Coxinha, pão de queijo e salgados de padaria.',
    postalCode: '01234000',
    street: 'Rua Maranhão',
    number: '180',
    neighborhood: 'Higienópolis',
    phone: '1131110025',
    minOrderCents: 1000,
    prepTimeMinutes: 12,
    feeCents: 500,
    etaMinutes: 25,
    categories: menu([
      [
        'Salgados',
        [
          item('Coxinha de frango', 'Coxinha grande com catupiry.', 1000, true),
          item('Coxinha de costela', 'Massa crocante e costela.', 1200),
          item('Pão de queijo', 'Seis unidades.', 1400),
          item('Pastel de carne', 'Pastel de forno.', 1100),
        ],
      ],
      [
        'Lanches',
        [
          item('Misto quente', 'Pão, queijo e presunto.', 1300),
          item('Pão na chapa', 'Com manteiga.', 700),
          item('Sanduíche natural', 'Frango e cenoura.', 1500),
          item('Esfiha de carne', 'Duas esfihas.', 900),
        ],
      ],
      [
        'Bebidas e doces',
        [
          item('Café coado', 'Xícara.', 400),
          item('Suco de laranja', 'Suco natural.', 800),
          item('Refrigerante lata', 'Lata de 350 ml.', 600),
          item('Brigadeiro', 'Dois brigadeiros.', 700),
        ],
      ],
    ]),
  }),
  store({
    slug: 'steakhouse-pinheiros',
    name: 'Steakhouse Pinheiros',
    ownerName: 'André Bife',
    description: 'Bife, picanha e acompanhamentos.',
    postalCode: '05422010',
    street: 'Rua dos Pinheiros',
    number: '900',
    neighborhood: 'Pinheiros',
    phone: '1131110026',
    minOrderCents: 4000,
    prepTimeMinutes: 25,
    feeCents: 1100,
    etaMinutes: 45,
    categories: menu([
      [
        'Carnes',
        [
          item('Bife ancho', 'Corte grelhado no ponto.', 7800, true),
          item('Picanha na chapa', 'Picanha fatiada.', 7200),
          item('Churrasco de alcatra', 'Alcatra e farofa.', 6400),
          item('Filé com fritas', 'Filé e batata frita.', 6800),
        ],
      ],
      [
        'Acompanhamentos',
        [
          item('Batata frita', 'Porção.', 1600),
          item('Arroz e feijão', 'Porção da casa.', 1200),
          item('Salada verde', 'Folhas e tomate.', 1000),
          item('Farofa', 'Farofa de bacon.', 800),
        ],
      ],
      [
        'Bebidas',
        [
          item('Refrigerante lata', 'Lata de 350 ml.', 700),
          item('Suco de laranja', 'Suco natural.', 1100),
          item('Água mineral', 'Garrafa de 500 ml.', 500),
          item('Café coado', 'Xícara.', 500),
        ],
      ],
    ]),
  }),
  store({
    slug: 'padaria-da-lapa',
    name: 'Padaria da Lapa',
    ownerName: 'Sônia Pão',
    description: 'Pão francês, salgados e bolo de padaria.',
    postalCode: '05010000',
    street: 'Rua Cardoso de Almeida',
    number: '600',
    neighborhood: 'Perdizes',
    phone: '1131110027',
    minOrderCents: 0,
    prepTimeMinutes: 12,
    feeCents: 500,
    etaMinutes: 25,
    categories: menu([
      [
        'Pães',
        [
          item('Pão francês', 'Quatro unidades.', 600, true),
          item('Pão na chapa', 'Com manteiga.', 800),
          item('Pão de queijo', 'Seis unidades.', 1200),
          item('Croissant de manteiga', 'Folhado.', 900),
        ],
      ],
      [
        'Salgados',
        [
          item('Coxinha', 'Coxinha de frango.', 800),
          item('Misto quente', 'Queijo e presunto.', 1300),
          item('Pastel de queijo', 'Pastel assado.', 1000),
          item('Sanduíche natural', 'Frango e cenoura.', 1500),
        ],
      ],
      [
        'Doces e café',
        [
          item('Café coado', 'Xícara.', 400),
          item('Bolo de cenoura', 'Fatia com cobertura.', 1000),
          item('Sonho', 'Com creme.', 800),
          item('Suco de laranja', 'Suco natural.', 800),
        ],
      ],
    ]),
  }),
  store({
    slug: 'sucos-da-praca',
    name: 'Sucos da Praça',
    ownerName: 'Elisa Fruta',
    description: 'Sucos naturais, vitaminas e açaí.',
    postalCode: '01310200',
    street: 'Avenida Paulista',
    number: '2000',
    neighborhood: 'Bela Vista',
    phone: '1131110028',
    minOrderCents: 1000,
    prepTimeMinutes: 8,
    feeCents: 400,
    etaMinutes: 20,
    categories: menu([
      [
        'Sucos',
        [
          item('Suco de laranja', 'Laranja espremida, 500 ml.', 1200, true),
          item('Suco de abacaxi', 'Abacaxi com hortelã.', 1200),
          item('Suco de maracujá', 'Maracujá natural.', 1300),
          item('Suco verde', 'Couve, limão e maçã.', 1400),
        ],
      ],
      [
        'Vitaminas',
        [
          item('Vitamina de banana', 'Banana, leite e aveia.', 1400),
          item('Vitamina de morango', 'Morango e leite.', 1500),
          item('Açaí 300 ml', 'Açaí e granola.', 1600),
          item('Açaí 500 ml', 'Açaí, banana e morango.', 2200),
        ],
      ],
      [
        'Para comer',
        [
          item('Sanduíche natural', 'Pão integral e frango.', 1600),
          item('Salada de frutas', 'Frutas da estação.', 1400),
          item('Brownie', 'Brownie de chocolate.', 900),
          item('Pão de queijo', 'Três unidades.', 800),
        ],
      ],
    ]),
  }),
];
