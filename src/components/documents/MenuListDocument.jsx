import { BUSINESS } from '../../lib/constants'
import { DOCUMENT_STYLES, Check, Watermark, PlainHeader, normalize } from './BookingDocument'

// Standalone companion to BookingDocument's contract (separate A4 sheet, not
// one of the contract's own pages — see Estrella Menu List A4.pdf). Column
// split matches that reference exactly (left/right groupings are a manual
// visual balance, not a slice of the array below).
const MENU_LIST = [
  {
    name: 'Pork Dishes',
    dishes: [
      'Pork Hamonado',
      'Pork Asado',
      'Creamy Menudo in Butter',
      'Filipino Menudo',
      'Hickory Pork',
      'Crispy Pork Kare-Kare',
      'Kapampangan Asadong Matua',
    ],
  },
  {
    name: 'Chicken Dishes',
    dishes: [
      'Chicken Alexander',
      'Creamy Chicken with Pineapples',
      'Chicken Pastel',
      'Chinese Style Roasted Chicken',
      'Chicken Afritada',
      'Chicken Buffalo',
      'Chicken Rosemary',
      'Chicken BBQ',
    ],
  },
  {
    name: 'Beef Dishes',
    dishes: [
      'Beef Broccoli',
      'Beef Caldereta',
      'Creamy Beef in Mushroom',
      'Beef Salpicao',
      'Beef Kare-Kare',
      'Beef Pares (Chinese Spice)',
    ],
  },
  {
    name: 'Pasta and Noodles',
    dishes: [
      'Filipino Spaghetti',
      'Italian Spaghetti (a bit sour)',
      'Carbonara',
      'Tuna Carbonara',
      'Chicken Alfredo',
      'Pancit Grande (any pancit by request)',
      'Pesto Pasta',
      'Charlie Chan Pasta',
    ],
  },
  {
    name: 'Vegetable Dishes',
    dishes: [
      'Mixed Veggies',
      'Chopsuey (Creamy or Original)',
      'Caesar Salad',
      'Lumpiang Gulay',
      'Stir-Fry Mongolian Vegetables',
      'Tofu with Beans in Oyster Sauce',
    ],
  },
  {
    name: 'Fish and Seafood',
    dishes: [
      'Fish Fillet in White Sauce',
      'Fish Fillet in Sweet and Sour Sauce',
      'Fish Fillet in Sweet Lemon Sauce',
      'Fish Fillet in Thousand Island Sauce',
      'Fish Fillet and Tofu in Oyster Sauce',
      'Mixed Seafood in Butter and Garlic',
    ],
  },
  {
    name: 'Juice and Drinks',
    dishes: ['Blue Lemonade', 'Red Tea', 'Lemon Iced Tea', 'Cucumber Lemonade', 'Black Gulaman'],
  },
  {
    name: 'Desserts',
    dishes: [
      'Panna Cotta',
      'Buko Pandan',
      'Mango Tapioca',
      'Coffee Jelly',
      'Fruit Salad',
      'Ube Jelly Tapioca',
      'Strawberry Jelly Tapioca',
      'Choco Jelly Tapioca',
    ],
  },
]

const LEFT_COLUMN = ['Pork Dishes', 'Chicken Dishes', 'Beef Dishes', 'Juice and Drinks']
const RIGHT_COLUMN = ['Pasta and Noodles', 'Vegetable Dishes', 'Fish and Seafood', 'Desserts']

function groupsByName(names) {
  return names.map((name) => MENU_LIST.find((g) => g.name === name))
}

function MenuGroup({ group, confirmedDishNames }) {
  return (
    <div>
      <div className="ct">{group.name}</div>
      {group.dishes.map((dish) => (
        <div className="cb" key={dish} style={{ padding: '2px 0', fontSize: 12.5 }}>
          <Check checked={confirmedDishNames.has(normalize(dish))} />
          <span>{dish}</span>
        </div>
      ))}
    </div>
  )
}

export default function MenuListDocument({ menuItems = [], watermark = false }) {
  const confirmedDishNames = new Set(
    menuItems.filter((item) => item.status === 'confirmed').map((item) => normalize(item.dish_name))
  )

  return (
    <div className="sns-doc">
      <style>{DOCUMENT_STYLES}</style>
      <div className="pg">
        <Watermark show={watermark} />
        <PlainHeader title="MENU LIST" subtitle="Tick your choices &middot; Final menu confirmed 2&ndash;3 days before your event" />
        <div className="bd" style={{ paddingTop: 14, gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '12px 28px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {groupsByName(LEFT_COLUMN).map((group) => (
                <MenuGroup key={group.name} group={group} confirmedDishNames={confirmedDishNames} />
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {groupsByName(RIGHT_COLUMN).map((group) => (
                <MenuGroup key={group.name} group={group} confirmedDishNames={confirmedDishNames} />
              ))}
            </div>
          </div>
          <div className="co" style={{ marginTop: 'auto' }}>
            <b>Good to know:</b> Steamed rice, water and ice are included. Menu availability depends on market
            supply, and late changes are subject to availability. Special dish in mind? Write it here:
            ______________________________________
          </div>
        </div>
        <div className="ft">
          <span>
            {BUSINESS.name} &middot; {BUSINESS.address} &middot; {BUSINESS.phone}
          </span>
          <span style={{ whiteSpace: 'nowrap' }}>Menu List &nbsp;&middot;&nbsp; Client initials: ______</span>
        </div>
      </div>
    </div>
  )
}
