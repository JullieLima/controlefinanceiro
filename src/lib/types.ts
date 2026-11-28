export type TxType = 'income' | 'expense'
export type PaymentKind = 'credit' | 'debit' | 'pix' | 'cash' | 'boleto' | 'transfer' | 'other'
export type CategoryKind = 'essential' | 'lifestyle' | 'savings'

export interface Account {
  id: string
  name: string
  type: string
  initial_balance: number
}

export interface PaymentMethod {
  id: string
  name: string
  kind: PaymentKind
  closing_day: number | null
  due_day: number | null
  credit_limit: number | null
  account_id: string | null
}

export interface Category {
  id: string
  name: string
  type: TxType
  kind: CategoryKind | null
  monthly_limit: number | null
  color: string
}

export interface Transaction {
  id: string
  account_id: string | null
  category_id: string | null
  payment_method_id: string | null
  type: TxType
  amount: number
  description: string
  date: string // data da compra / lançamento (YYYY-MM-DD)
  ref_date: string // define o mês de controle (cartão: vencimento da fatura)
  paid: boolean
  is_fixed: boolean
  installments: number
  installment_number: number
  group_id: string | null
}

export interface Debt {
  id: string
  name: string
  creditor: string
  original_amount: number
  remaining_amount: number
  interest_rate: number
  monthly_payment: number
  due_day: number | null
  status: 'active' | 'paid' | 'negotiating'
  notes: string
  offer_amount: number
  offer_date: string | null
}

export interface DebtOffer {
  id: string
  debt_id: string
  amount: number
  date: string
  note: string
}

export interface Goal {
  id: string
  name: string
  target_amount: number
  current_amount: number
  deadline: string | null
}

export interface Investment {
  id: string
  name: string
  type: string
  institution: string
  invested_amount: number
  current_value: number
  ticker: string | null
  quantity: number | null
  avg_price: number | null
}

export interface Snapshot {
  id: string
  date: string
  total_invested: number
  total_value: number
}
