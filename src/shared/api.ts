import type { Result } from './result'
import type {
  SystemInfo,
  DbSelfCheck,
  UpdateStatus,
  ActivateInput,
  CreateFirstOwnerInput,
  SignInInput,
  PinInput,
  RestoreInput,
  LookupsListInput,
  LookupsAddInput,
  LookupsUpdateInput,
  LookupsDeactivateInput,
  SettingsSetInput,
  AuditListInput,
  ProductDeactivateInput,
  ProductIdInput,
  ListVariantsInput,
  SupplierDeactivateInput,
  SupplierBalanceInput,
  SupplierPaymentGetInput,
  StockLevelsInput,
  LowStockInput,
  NearExpiryInput,
  StockAdjustResult,
  NearExpiryItem,
  OpeningPartyListInput,
  OpeningWizardState,
  ImportPreview,
  ImportResult,
  ScanBarcodeInput,
  ScannedItem,
  CartAddLineInput,
  CartUpdateLineInput,
  CartRemoveLineInput,
  ListHeldInput,
  OutstandingCreditInput,
  OpenDrawerInput,
  PrintReceiptInput,
  SaveInvoicePdfInput,
  PrintQuotationInput,
  PurchasePrintInvoiceInput,
  PurchasePrintOutcome,
  ReturnPrintInvoiceInput,
  ReturnPrintOutcome,
  ReturnableLinesInput,
  ReturnablePurchaseLinesInput,
  CompleteSaleResponse,
  PrintOutcome,
  DrawerOutcome,
  PrinterInfo,
  CustomerWithBalance,
  CustomerDeactivateInput,
  CustomerBalanceInput,
  UserListInput,
  CreateUserInput,
  UpdateUserInput,
  SetUserPasswordInput,
  SetUserPinInput,
  UserIdInput,
  OnExisting,
  ProductImportPreview,
  ProductImportResult,
  BarcodeGenerateInput,
  BarcodeGenerateMissingInput,
  LabelPrintInput,
  BarcodeGenerateResult,
  GenerateMissingResult,
  LabelPrintResult
} from './ipc'
import type {
  CompleteSaleInput,
  DiscardSaleInput,
  HoldSaleInput,
  PreviewPromotionsInput,
  ResumeSaleInput,
  SaleByInvoiceNoInput,
  SaleDetail,
  SaleGetInput,
  SaleLineInput,
  SaleListInput,
  SaleListItem,
  SaleQuotationInput,
  QuotationData,
  SaveQuoteInput,
  VoidSaleInput
} from './sales'
import type {
  CreateReturnInput,
  ListReturnsInput,
  GetReturnInput,
  ReturnDetail,
  ReturnableSale,
  ReturnListItem
} from './returns'
import type {
  CommitOpeningInput,
  CustomerGetInput,
  CustomerListInput,
  DeleteOpeningPayableInput,
  DeleteOpeningReceivableInput,
  DeleteOpeningStockLineInput,
  OpeningCashInput,
  OpeningPayable,
  OpeningPayableInput,
  OpeningReceivable,
  OpeningReceivableInput,
  OpeningSetup,
  OpeningStockLine,
  OpeningStockLineInput,
  OpeningStockListInput,
  UpdateOpeningPayableInput,
  UpdateOpeningReceivableInput,
  UpdateOpeningStockLineInput
} from './opening'
// The canonical Phase-7 customer contract. `list` / `get` still take the '@shared/opening' schemas
// above; everything that carries the new profile fields, the ledger and payments comes from here.
import type {
  Customer,
  CreateCustomerInput,
  UpdateCustomerInput,
  CustomerLedgerInput,
  CustomerLedgerPage,
  CustomerPayment,
  RecordCustomerPaymentInput
} from './customers'
// The BUYING contract, and now the SINGLE home of the supplier record schemas — the duplicate
// product-supplier CRUD that './catalog' used to own is gone, so no aliasing is needed any more.
import type {
  Supplier,
  SupplierInput,
  UpdateSupplierInput,
  SupplierListInput,
  SupplierGetInput,
  SupplierLedgerInput,
  RecordSupplierPaymentInput,
  SupplierPayment,
  SupplierLedgerPage,
  SupplierWithBalance
} from './suppliers'
import type {
  CreatePurchaseInput,
  ListPurchasesInput,
  GetPurchaseInput,
  PurchaseDetail,
  PurchaseListItem,
  VoidPurchaseInput
} from './purchases'
import type {
  CreatePurchaseReturnInput,
  ListPurchaseReturnsInput,
  GetPurchaseReturnInput,
  PurchaseReturnDetail,
  PurchaseReturnListItem,
  ReturnablePurchase
} from './purchase-returns'
import type {
  Shift,
  ShiftDetail,
  ShiftListItem,
  ZReport,
  CashMovement,
  OpenShiftInput,
  CloseShiftInput,
  CashMovementInput,
  ListShiftsInput,
  GetShiftInput
} from './shifts'
import type {
  AddBarcodeInput,
  AdjustStockInput,
  Batch,
  BatchListInput,
  BarcodeMatch,
  BarcodeReplacement,
  CreateBatchInput,
  CreateProductInput,
  CreateVariantGroupInput,
  DeleteProductPackInput,
  DeleteProductSupplierInput,
  PagedResult,
  Product,
  ProductBarcode,
  ProductDetail,
  ProductGetInput,
  ProductListInput,
  ProductListItem,
  ProductSearchInput,
  ProductPack,
  ProductSupplier,
  ReplaceBarcodeInput,
  ResolveBarcodeInput,
  SaveProductPackInput,
  SaveProductSupplierInput,
  StockLevel,
  StockLevelInput,
  StockMovement,
  StockMovementListInput,
  UpdateProductInput,
  VariantGroup
} from './catalog'
import type { AuditEntry, BackupResult, Lookup, User } from './types'
import type { Account, TrialBalance } from './accounting'
import type { AppState } from './app-state'
import type { ReportRequest } from './reports'
import type { ReportPayload } from './report-export'
import type {
  CreateExpenseInput,
  ListExpensesInput,
  GetExpenseInput,
  ExpenseDetail,
  ExpenseList
} from './expenses'
import type {
  AdjustPointsInput,
  LoyaltyBalance,
  LoyaltyBalanceInput,
  LoyaltyHistoryInput,
  LoyaltyMovementRow
} from './loyalty'
import type {
  CreatePromotionInput,
  DeactivatePromotionInput,
  GetPromotionInput,
  LinePromotionResult,
  ListPromotionRulesInput,
  ListPromotionsInput,
  PromotionDetail,
  PromotionList,
  PromotionRule,
  SetPromotionRulesInput,
  UpdatePromotionInput
} from './promotions'
import type { ListPeriodsInput, LockPeriodInput, PeriodRow, UnlockPeriodInput } from './periods'
import type {
  AddStockTakeLinesInput,
  ApplyStockTakeInput,
  ApplyStockTakeResult,
  CancelStockTakeInput,
  CreateStockTakeInput,
  ListStockTakesInput,
  RemoveStockTakeLineInput,
  SetCountInput,
  StockTakeDetail,
  StockTakeIdInput,
  StockTakeLineRow,
  StockTakeRow
} from './stock-take'

/**
 * The shape of `window.pos` — the ENTIRE surface the renderer has.
 *
 * It lives in `shared/` rather than in preload so the renderer can be typed against it without
 * dragging Electron's Node-flavoured types into the browser build. The preload declares
 * `const api: PosApi`, so if a method here has no implementation, the build fails.
 *
 * Every capability is listed explicitly. There is deliberately NO generic `invoke(channel, args)`
 * escape hatch — that would hand the renderer the whole IPC surface and make the whitelist a
 * decoration. (CLAUDE.md §3)
 */
export interface PosApi {
  system: {
    getInfo: () => Promise<Result<SystemInfo>>
    dbSelfCheck: () => Promise<Result<DbSelfCheck>>
  }

  updates: {
    check: () => Promise<Result<UpdateStatus>>
    onStatus: (callback: (status: UpdateStatus) => void) => () => void
  }

  /** What screen should we be on? Answered by MAIN, never worked out in the renderer. */
  app: {
    getState: () => Promise<Result<AppState>>
  }

  license: {
    activate: (input: ActivateInput) => Promise<Result<AppState>>
  }

  auth: {
    createFirstOwner: (input: CreateFirstOwnerInput) => Promise<Result<AppState>>
    signIn: (input: SignInInput) => Promise<Result<AppState>>
    signInWithPin: (input: PinInput) => Promise<Result<AppState>>
    signOut: () => Promise<Result<AppState>>
  }

  backup: {
    /** Always allowed — even on an expired licence. Their data is never held hostage. */
    run: () => Promise<Result<BackupResult>>
    chooseFolder: () => Promise<Result<string | null>>
    restore: (input: RestoreInput) => Promise<Result<{ restoredFrom: string; safetyCopy: string }>>
  }

  lookups: {
    list: (input: LookupsListInput) => Promise<Result<Lookup[]>>
    add: (input: LookupsAddInput) => Promise<Result<Lookup>>
    update: (input: LookupsUpdateInput) => Promise<Result<Lookup>>
    deactivate: (input: LookupsDeactivateInput) => Promise<Result<boolean>>
  }

  settings: {
    getAll: () => Promise<Result<Record<string, unknown>>>
    set: (input: SettingsSetInput) => Promise<Result<Record<string, unknown>>>
  }

  ledger: {
    /** Reading the books is a READ — it keeps working on an expired licence, deliberately. */
    trialBalance: () => Promise<Result<TrialBalance>>
    accounts: () => Promise<Result<Account[]>>
  }

  audit: {
    list: (
      input: AuditListInput
    ) => Promise<Result<{ rows: AuditEntry[]; total: number; page: number; pageSize: number }>>
  }

  /**
   * THE CATALOG — the legacy "Item Detail" screen.
   *
   * Note what is NOT here: any way to write a stock figure. `create` and `update` have no stock
   * field, and there is no `setStock`. Stock is SUM(stock_movements.qty_m), and the only way to move
   * it is `stock.adjust`, which demands a reason code and writes the cashier's name against it.
   * `ProductDetail.stock` and `ProductListItem.onHandM` are derived on read, and are READ-ONLY.
   */
  products: {
    /** Paginated. Search matches stock code, item name, the Urdu name, and barcodes. */
    list: (input: ProductListInput) => Promise<Result<PagedResult<ProductListItem>>>
    /**
     * THE SELL SCREEN'S TYPEAHEAD. Gated at `catalog.search` (cashier), narrower than `list` above
     * (`report.view`, manager) — no page, no sort, no filters, capped result count. A search term is
     * required.
     */
    search: (input: ProductSearchInput) => Promise<Result<PagedResult<ProductListItem>>>
    /** Everything the product form needs — product, barcodes, packs, suppliers, batches, stock. */
    get: (input: ProductGetInput) => Promise<Result<ProductDetail>>
    create: (input: CreateProductInput) => Promise<Result<ProductDetail>>
    /** Send ONLY the fields the form edited. A whole object posted back wipes what it never loaded. */
    update: (input: UpdateProductInput) => Promise<Result<ProductDetail>>
    /** Never a delete: last year's sale still points at this row and its receipt must still print. */
    deactivate: (input: ProductDeactivateInput) => Promise<Result<Product>>
    createVariantGroup: (input: CreateVariantGroupInput) => Promise<Result<VariantGroup>>
    listVariants: (input: ListVariantsInput) => Promise<Result<Product[]>>
  }

  /**
   * THE ANYTIME PRODUCT IMPORTER — bulk add or reprice the catalogue, on any day of the shop's life.
   *
   * NOT the opening importer (`opening.previewImport` etc). That one posts opening stock movements and
   * journals and is FROZEN by the shop's first sale. This one touches ONLY the catalogue: it never
   * posts a journal, never moves stock, never writes cost — so it is safe on a live, trading shop, and
   * a MANAGER owns it ('product.manage'), not the owner.
   *
   * Same file-in-main discipline as the opening trio: none of these three takes a file PATH. Main opens
   * the dialog, main reads the bytes, main remembers the pick and its hash. The renderer can only ever
   * say "the one the user chose". (CLAUDE.md §3.)
   *
   * `template` and `preview` are READS and keep working on an expired licence — a shop must always be
   * able to get its catalogue out and see what an import would do. Only `apply` writes. (CLAUDE.md §6.)
   */
  productImport: {
    /** Build the items template — PRE-FILLED with every item the shop has — and save it where the owner
     *  says. Returns the path written, or NULL if they closed the save dialog. An EXPORT: no licence gate. */
    downloadTemplate: () => Promise<Result<string | null>>

    /**
     * Pick the filled-in file and say WHAT WOULD HAPPEN, under the chosen mode. WRITES NOTHING.
     * `onExisting`: 'skip' leaves existing items untouched; 'update-prices' updates only the price of an
     * existing item whose price differs. NULL = they closed the file picker. If `errors` is non-empty
     * the import is refused — by MAIN, even if the screen offers the button anyway.
     */
    previewImport: (onExisting: OnExisting) => Promise<Result<ProductImportPreview | null>>

    /**
     * DO IT — using the file they just previewed, in ONE transaction, or not at all. One bad row refuses
     * the WHOLE file. It never moves stock, never posts a journal, never writes cost. `onExisting` must
     * MATCH the mode the file was previewed under, or main asks for a re-preview (what is on screen would
     * no longer be what the import does). NULL = no previewed file and they closed the picker.
     */
    applyImport: (onExisting: OnExisting) => Promise<Result<ProductImportResult | null>>
  }

  barcode: {
    /** Make an EAN-13 for ONE loose item that has none, store it as its (primary) barcode. WRITE. */
    generate: (input: BarcodeGenerateInput) => Promise<Result<BarcodeGenerateResult>>
    /** Make one for every item without a barcode (or just the given ids). Counts what it did. WRITE. */
    generateMissing: (input: BarcodeGenerateMissingInput) => Promise<Result<GenerateMissingResult>>
    /**
     * Print a peel-and-stick label SHEET (a PDF) for the chosen items and copy counts. An EXPORT — it
     * works on an expired licence. `path` is NULL if the owner closed the save dialog; `skippedNoBarcode`
     * names items that had no barcode to print (generate one first).
     */
    printLabels: (input: LabelPrintInput) => Promise<Result<LabelPrintResult>>
  }

  stock: {
    /** Paginated stock list. Every figure DERIVED from movements — no stored stock column exists. */
    levels: (input: StockLevelsInput) => Promise<Result<PagedResult<StockLevel>>>
    /** One item's BALANCE QUANTITY panel. `onHandM` is the on-hand figure. Read-only. */
    level: (input: StockLevelInput) => Promise<Result<StockLevel>>
    /** The legacy "SHOW HISTORY" panel: this item's movements, newest first. Paginated. */
    movements: (input: StockMovementListInput) => Promise<Result<PagedResult<StockMovement>>>
    /** The re-order report: everything at or below its re-order level. */
    lowStock: (input: LowStockInput) => Promise<Result<PagedResult<StockLevel>>>
    /** Batches about to expire (and every batch already past its date). */
    nearExpiry: (input: NearExpiryInput) => Promise<Result<PagedResult<NearExpiryItem>>>
    /**
     * THE ONLY WAY STOCK EVER CHANGES BY HAND. Signed qtyM, mandatory reason code from
     * lookups('adjustment_reason'). Posts the movement, the journal and the audit row together.
     */
    adjust: (input: AdjustStockInput) => Promise<Result<StockAdjustResult>>
  }

  catalog: {
    /**
     * THE SCANNER'S HOT PATH. Resolves against product barcodes AND pack barcodes — a carton
     * barcode returns the product and its pack, so one scan sells 24 pieces at the carton price.
     *
     * An unknown code returns `{ ok: true, data: null }`, NOT an error. A shopper's loyalty card
     * swiped at the till is an everyday event, not a fault, and the cashier gets "not found" rather
     * than a red error box.
     */
    findByBarcode: (input: ResolveBarcodeInput) => Promise<Result<BarcodeMatch | null>>
    listBarcodes: (input: ProductIdInput) => Promise<Result<ProductBarcode[]>>
    addBarcode: (input: AddBarcodeInput) => Promise<Result<ProductBarcode>>
    /**
     * The legacy "REPLACE BARCODE" panel. The old code is DEMOTED, never deleted — the tins already
     * on the shelf carry it, and they must keep scanning at the counter for as long as they exist.
     */
    replaceBarcode: (
      input: ReplaceBarcodeInput
    ) => Promise<
      Result<{ old: ProductBarcode; new: ProductBarcode; replacement: BarcodeReplacement }>
    >
    barcodeReplacements: (input: ProductIdInput) => Promise<Result<BarcodeReplacement[]>>

    /** ALTERNATE PACKINGS: each pack has its own cost, retail, wholesale and barcode. */
    listPacks: (input: ProductIdInput) => Promise<Result<ProductPack[]>>
    savePack: (input: SaveProductPackInput) => Promise<Result<ProductPack>>
    deletePack: (input: DeleteProductPackInput) => Promise<Result<boolean>>

    /**
     * MULTIPLE SUPPLIERS: each with its own supplier item code and its own price. This is the LINK
     * only — the supplier record's own list/get/create/update live under `suppliers` below.
     */
    listProductSuppliers: (input: ProductIdInput) => Promise<Result<ProductSupplier[]>>
    linkSupplier: (input: SaveProductSupplierInput) => Promise<Result<ProductSupplier>>
    unlinkSupplier: (input: DeleteProductSupplierInput) => Promise<Result<boolean>>

    listBatches: (input: BatchListInput) => Promise<Result<PagedResult<Batch>>>
    addBatch: (input: CreateBatchInput) => Promise<Result<Batch>>
  }

  /**
   * THE OPENING SETUP WIZARD — what the shop ALREADY HAD on the day it started using this app.
   *
   * Without it the books believe the shop began with nothing, and the first tin sold — a tin bought
   * last year — shows 100% profit, because as far as the ledger knows it cost nothing.
   *
   * OWNER ONLY. Every write below is gated on `settings.manage` in MAIN, not here. Everything except
   * the three reads changes the shop's books, and `commit` posts all of them at once.
   *
   * ADD / UPDATE / REMOVE are worksheet edits. NOTHING is in the books until `commit`, and after
   * `commit` nothing on this list can be changed at all — see `OpeningWizardState.canEdit`.
   */
  opening: {
    /**
     * The review screen, and the wizard's own state. A READ: it keeps working on an expired licence.
     * `canEdit` is composed in main from the freeze rule — see OpeningWizardState.
     */
    getSummary: () => Promise<Result<OpeningWizardState>>

    /**
     * Cash in the till, money in the bank, and the date the balances are AS AT.
     * Send ONLY the fields the step actually edited — a whole object posted back with `openingBank: 0`
     * because the form never loaded it is how a bank balance gets wiped. (Trap #18.)
     */
    setCashAndBank: (input: OpeningCashInput) => Promise<Result<OpeningSetup>>

    /** The stock sheet, paginated — a shop may open with thousands of lines. */
    listStockLines: (input: OpeningStockListInput) => Promise<Result<PagedResult<OpeningStockLine>>>
    /**
     * One line: "I have 40 of these and they cost me 91.0417 each."
     * `unitCost` is the 4-dp COST — what the shop PAID. A retail price here would state the cost a
     * hundred times too low and quietly falsify every profit report the shop ever runs.
     * Batch and expiry are OPTIONAL, and only for a product flagged `track_batches`.
     */
    addStockLine: (input: OpeningStockLineInput) => Promise<Result<OpeningStockLine>>
    updateStockLine: (input: UpdateOpeningStockLineInput) => Promise<Result<OpeningStockLine>>
    removeStockLine: (input: DeleteOpeningStockLineInput) => Promise<Result<boolean>>

    /** CUSTOMER UDHAAR: what customers already owe the shop. One row per customer. */
    listReceivables: (
      input: OpeningPartyListInput
    ) => Promise<Result<PagedResult<OpeningReceivable>>>
    addReceivable: (input: OpeningReceivableInput) => Promise<Result<OpeningReceivable>>
    updateReceivable: (input: UpdateOpeningReceivableInput) => Promise<Result<OpeningReceivable>>
    removeReceivable: (input: DeleteOpeningReceivableInput) => Promise<Result<boolean>>

    /** SUPPLIER DUES: what the shop already owes suppliers. One row per supplier. */
    listPayables: (input: OpeningPartyListInput) => Promise<Result<PagedResult<OpeningPayable>>>
    addPayable: (input: OpeningPayableInput) => Promise<Result<OpeningPayable>>
    updatePayable: (input: UpdateOpeningPayableInput) => Promise<Result<OpeningPayable>>
    removePayable: (input: DeleteOpeningPayableInput) => Promise<Result<boolean>>

    /**
     * THE ONE-WAY DOOR. Posts every opening stock movement and every opening journal — balanced,
     * against Opening Balance Equity — in ONE transaction. It cannot be undone and it cannot be run
     * twice: a second commit would post the whole opening balance AGAIN, with the trial balance still
     * balancing perfectly, and nothing downstream would ever catch it. Main refuses it on `status`.
     */
    commit: (input: CommitOpeningInput) => Promise<Result<OpeningWizardState>>

    // ── THE EXCEL IMPORT — a shop's whole life, migrated in one upload ────────────────────────────
    //
    // NOT ONE OF THESE THREE TAKES A FILE PATH, and that is the point. The renderer cannot name a file
    // and has no filesystem to name it on: main opens the dialog, main reads the bytes, and main
    // remembers which file the owner picked. All the screen can say is "the one the user chose".
    // (CLAUDE.md §3 — no fs in the renderer, not hidden, not "just for now".)

    /**
     * Build the Excel template — PRE-FILLED with every item the shop already has — and save it wherever
     * the owner says. Returns the path it was written to, so the screen can tell them where it went, or
     * NULL if they closed the save dialog.
     *
     * This is an EXPORT, and it keeps working on an expired licence. A shop that cannot get its own
     * catalogue out of the app is a shop we have taken hostage. (CLAUDE.md §6)
     */
    downloadTemplate: () => Promise<Result<string | null>>

    /**
     * Pick the filled-in file and say WHAT WOULD HAPPEN. WRITES NOTHING — not one row, not one lookup.
     * NULL = they closed the file picker.
     *
     * `errors` is every problem in the whole file, not just the first: the owner has one spreadsheet
     * open, and being told about one broken cell at a time is how people give up and type 900 rows in
     * by hand instead. If it is non-empty, the import is refused — and refused again by MAIN even if
     * the screen offers the button anyway.
     */
    previewImport: () => Promise<Result<ImportPreview | null>>

    /**
     * DO IT — using the file they just previewed, so they do not have to find it twice.
     *
     * OWNER ONLY, and one transaction: every item, every customer, every supplier and the whole draft,
     * or none of it. A half-imported shop — some items in, some not, stock that does not match the
     * ledger — is worse than no import at all, because nobody can tell which half is real.
     *
     * IT DOES NOT COMMIT THE OPENING BALANCES. It fills in the draft. The owner reviews it and presses
     * Commit himself — that door is still ahead of him, and it only opens once.
     *
     * NULL = there was no previewed file and they closed the file picker.
     */
    applyImport: () => Promise<Result<ImportResult | null>>
  }

  /**
   * CUSTOMERS — minimal on purpose. The customer ledger, loyalty and per-customer pricing are Phase 7.
   * This exists now because opening udhaar has to be owed BY SOMEBODY.
   *
   * NOTE WHAT IS ABSENT: a balance. There is no field to type one into and no endpoint that writes
   * one. What a customer owes is DERIVED from the ledger, exactly as stock is derived from movements.
   * `creditLimit` is a different thing entirely: how much udhaar they are ALLOWED to run up.
   */
  customers: {
    /**
     * Paginated, searches name AND phone (two customers really are both called Muhammad Rashid).
     * Gated 'sale.create' in MAIN — NOT 'report.view' — because the TILL needs it: a credit (udhaar)
     * sale must name the customer, and a cashier who cannot list customers cannot take udhaar. Returns
     * plain customer records — no balance, no cost.
     */
    list: (input: CustomerListInput) => Promise<Result<PagedResult<Customer>>>
    /**
     * THE PHASE-7 CUSTOMERS SCREEN: every customer WITH their derived udhaar balance. Manager-gated
     * ('report.view') — this is the aging of the shop's receivables, not a till lookup. The balance is
     * computed only for the page's rows, never the whole table (assume 100k+ customers).
     */
    listWithBalances: (input: CustomerListInput) => Promise<Result<PagedResult<CustomerWithBalance>>>
    /** One customer record by id — the same fields as `list`, for resolving a `customerId`. */
    get: (input: CustomerGetInput) => Promise<Result<Customer>>
    create: (input: CreateCustomerInput) => Promise<Result<Customer>>
    /** Send ONLY the fields the form edited. (Trap #18.) */
    update: (input: UpdateCustomerInput) => Promise<Result<Customer>>
    /** Retire — never delete. Last year's credit sale still points at the row. */
    deactivate: (input: CustomerDeactivateInput) => Promise<Result<Customer>>
    /**
     * ONE PAGE of the running udhaar statement, OLDEST FIRST, with a running balance per row — it reads
     * like a bank statement. The page also carries the current derived `balance` and `creditLimit` for
     * the header. Correct whichever screen recorded a payment (CLAUDE.md trap #17).
     */
    ledger: (input: CustomerLedgerInput) => Promise<Result<CustomerLedgerPage>>
    /** What the customer owes RIGHT NOW — DERIVED on read (opening + credit sales − payments). */
    balance: (input: CustomerBalanceInput) => Promise<Result<number>>
    /**
     * Record an udhaar repayment. Posts DR Cash/Bank · CR Receivable in ONE transaction and audits WHO
     * took the money, WHEN. A split settlement (part cash, part cheque) is TWO calls, one per method.
     * Overpayment is allowed — the balance goes negative, the shop owes them. `userId` and `at` come
     * from MAIN, never the renderer.
     */
    recordPayment: (input: RecordCustomerPaymentInput) => Promise<Result<CustomerPayment>>
  }

  /**
   * SUPPLIERS — who the shop buys from, and who it owes money to. The mirror of `customers`.
   *
   * NOTE WHAT IS ABSENT: a balance. There is no field to type one into and no method that writes one.
   * What the shop owes a supplier is DERIVED from the ledger (opening payable + purchase payables −
   * payments), exactly as stock is derived from movements — see `supplierLedger`. Writes are gated
   * 'supplier.manage' in MAIN, reads 'supplier.view'. (This whitelist is a boundary, not the check.)
   */
  suppliers: {
    /** Paginated, searches name AND phone (two distributors can carry the same trading name). */
    list: (input: SupplierListInput) => Promise<Result<PagedResult<Supplier>>>
    /** One supplier record by id — for resolving a `supplierId`. */
    get: (input: SupplierGetInput) => Promise<Result<Supplier>>
    create: (input: SupplierInput) => Promise<Result<Supplier>>
    /** Send ONLY the fields the form edited. A whole object posted back wipes what it never loaded. (Trap #18.) */
    update: (input: UpdateSupplierInput) => Promise<Result<Supplier>>
    /** Retire — never delete. Last year's purchase still points at the row. */
    deactivate: (input: SupplierDeactivateInput) => Promise<Result<Supplier>>
  }

  /**
   * PURCHASES — a goods-received note. The mirror of a sale, pointing the other way: a sale takes stock
   * OUT and brings money IN; a purchase brings stock IN at a real landed cost and either pays for it now
   * or owes the supplier the rest.
   *
   * THE RENDERER SENDS INTENT; MAIN DECIDES THE MONEY. A line says WHAT was received, HOW MANY and at
   * WHAT COST — main freezes each line's value from the stock movement it creates, computes the payable
   * (grandTotal − paidTotal), and posts one balanced journal. `create` is gated 'purchase.manage' in MAIN
   * and WRITES; the two reads are 'purchase.view' and keep working on an expired licence.
   */
  purchases: {
    /**
     * RECEIVE GOODS. ONE transaction: stock in at the landed cost (re-averaging the weighted cost), one
     * balanced journal (DR Inventory/Input Tax, CR tenders/Payable), audited. Returns the frozen GRN.
     */
    create: (input: CreatePurchaseInput) => Promise<Result<PurchaseDetail>>
    /** The purchases list — paginated and indexed, newest first. Filterable by supplier and date range. */
    list: (input: ListPurchasesInput) => Promise<Result<PagedResult<PurchaseListItem>>>
    get: (input: GetPurchaseInput) => Promise<Result<PurchaseDetail>>
    /**
     * CANCEL A WRONGLY-KEYED BILL — the shopkeeper's "Correct this invoice". `sales.void` pointing the
     * other way: the stock comes back OFF at the cost it came ON at, the journal is contra-posted by
     * mirroring the original's own lines, and the document is MARKED, never deleted — it keeps its
     * number and every line. Returns the same frozen `PurchaseDetail`, now `status: 'voided'`.
     *
     * MAIN refuses a paid bill, one with supplier returns against it, an already-cancelled one and a
     * locked month, each with a sentence to show the shopkeeper verbatim. Reversing stock that has since
     * been SOLD would drive the shelf negative: on the shop's default `selling.negativeStock: 'warn'`
     * the first attempt is refused, and the screen re-sends with `acceptNegativeStock: true` once the
     * manager has seen the warning and confirmed. On 'block' that flag cannot rescue it — MAIN decides.
     */
    void: (input: VoidPurchaseInput) => Promise<Result<PurchaseDetail>>
    /**
     * PRINT, OR SAVE AS PDF, THE A4 INVOICE FOR A PURCHASE. A PURCHASE ID and a mode — main reads the
     * bill and builds the full-page, letterhead invoice from the frozen line totals. 'print' sends it to
     * the printer; 'pdf' opens a save dialog and writes the PDF, for a shop with no A4 printer that emails
     * the invoice. An EXPORT — 'purchase.view', works on an expired licence, never a write. (CLAUDE.md §6.)
     */
    printInvoice: (input: PurchasePrintInvoiceInput) => Promise<Result<PurchasePrintOutcome>>
  }

  /**
   * RETURNS TO SUPPLIER — goods going BACK to where they came from, and the credit that follows.
   *
   * `returns` reflected: a customer return takes stock IN and pays money OUT; this sends stock BACK OUT
   * and either lowers what the shop OWES ('supplier_credit' → DR Payable) or brings a refund IN
   * ('refund' → DR Cash/Bank).
   *
   * THE RENDERER SENDS INTENT, MAIN DECIDES THE MONEY. A line says WHICH purchase line the goods came in
   * on and HOW MANY go back — never what they are worth. GOODS LEAVE AT THE COST THEY CAME IN AT: main
   * copies the purchase line's FROZEN 4-dp unit_cost (buy 10 @ Rs 60 then 10 @ Rs 80 and send one of the
   * FIRST tins back → Inventory falls by Rs 60, not the Rs 70 average), and reads the movement's own
   * frozen value back as the line total. Every figure a screen shows is MAIN's — the renderer never
   * computes a total (CLAUDE.md §4).
   *
   * `create` is the ONLY write: 'purchaseReturn.manage' + assertWritable, enforced in MAIN. The three
   * reads are 'purchase.view' and keep working on an expired licence — an expired shop can still look a
   * bill up and browse what it sent back. (CLAUDE.md §6.)
   */
  purchaseReturns: {
    /**
     * SEND GOODS BACK. ONE transaction: a negative 'purchase_return' movement per line at the purchase
     * line's frozen cost onto the batch it arrived on, the input tax handed back pro-rata
     * (remainder-on-last, so a bill returned in pieces sums back to its tax_total exactly), one balanced
     * journal (CR Inventory + CR Input Tax, DR Payable or the refund tender), audited with a reason code.
     */
    create: (input: CreatePurchaseReturnInput) => Promise<Result<PurchaseReturnDetail>>
    /**
     * THE RETURN-TO-SUPPLIER SCREEN'S FIRST MOVE: look a purchase up and see, per line, what was received,
     * what has already gone back, and what remains returnable — with the frozen cost the goods will leave
     * at, so the picker can show what the credit is worth before anything is committed.
     */
    returnableLines: (input: ReturnablePurchaseLinesInput) => Promise<Result<ReturnablePurchase>>
    /** The returns-to-supplier history — paginated and indexed. Filterable by purchase, supplier and date. */
    list: (input: ListPurchaseReturnsInput) => Promise<Result<PagedResult<PurchaseReturnListItem>>>
    /** One return, with its lines and the joined labels — the detail view and the debit note. */
    get: (input: GetPurchaseReturnInput) => Promise<Result<PurchaseReturnDetail>>
  }

  /**
   * THE SUPPLIER LEDGER — the running account the shop keeps WITH each supplier, and the dues it pays
   * back. The mirror of the customer udhaar ledger, reflected: a customer OWES the shop, a supplier is
   * OWED BY it.
   *
   * NOTE WHAT IS ABSENT: any way to SET what the shop owes. `balance`, `listWithBalances` and `ledger` all
   * DERIVE it on read (opening payable + purchase payables − payments) and reconcile to the paisa with GL
   * Accounts Payable — they never write it. `recordPayment` posts a payable paid down (DR Payable, CR
   * Cash/Bank); it lowers the derived balance, it does not set it. Reads are gated 'supplier.view' in
   * MAIN; `recordPayment` is 'supplier.pay'.
   */
  supplierLedger: {
    /** What the shop owes a supplier RIGHT NOW — DERIVED on read (opening + purchase payables − payments). */
    balance: (input: SupplierBalanceInput) => Promise<Result<number>>
    /**
     * ONE PAGE of a supplier's statement, OLDEST FIRST, with a running balance per row — it reads like a
     * bank statement. The page also carries the current derived `balance` for the header. Correct
     * whichever screen recorded a payment (CLAUDE.md trap #17).
     */
    ledger: (input: SupplierLedgerInput) => Promise<Result<SupplierLedgerPage>>
    /**
     * Every supplier WITH their derived payable balance — the Suppliers screen. The balance is computed
     * only for the page's rows, never the whole table (assume 100k+ suppliers).
     */
    listWithBalances: (
      input: SupplierListInput
    ) => Promise<Result<PagedResult<SupplierWithBalance>>>
    /**
     * Record a payment to a supplier. Posts DR Accounts Payable · CR Cash/Bank in ONE transaction and
     * audits WHO paid, WHEN. A split settlement (part cash, part cheque) is TWO calls, one per method.
     * Overpayment is allowed — the balance goes negative, the supplier owes the shop. `userId` and `at`
     * come from MAIN, never the renderer.
     */
    recordPayment: (input: RecordSupplierPaymentInput) => Promise<Result<SupplierPayment>>
    /** Read one supplier payment by id — for the payment receipt. */
    getPayment: (input: SupplierPaymentGetInput) => Promise<Result<SupplierPayment>>
  }

  /**
   * USERS & ROLES — OWNER ONLY. Every method is gated 'user.manage' in MAIN; the UI hiding a button is
   * a courtesy, not a control (CLAUDE.md §4). A user is NEVER deleted — retired and restored — so last
   * year's sale keeps a name on it, and the shop must always keep one active owner (the service refuses
   * the write that would strand it). A password or PIN goes IN but NEVER comes back: the only thing the
   * renderer ever learns is whether a PIN is set (`User.hasPin`).
   */
  users: {
    /** Paginated. Shows active AND retired staff, so the owner can reactivate someone they re-hired. */
    list: (input: UserListInput) => Promise<Result<PagedResult<User>>>
    create: (input: CreateUserInput) => Promise<Result<User>>
    /** Send ONLY the fields the form edited (trap #18). The last active owner cannot be demoted. */
    update: (input: UpdateUserInput) => Promise<Result<User>>
    setPassword: (input: SetUserPasswordInput) => Promise<Result<User>>
    /** Set the counter quick-switch PIN, or clear it with `pin: null`. No two active staff share a PIN. */
    setPin: (input: SetUserPinInput) => Promise<Result<User>>
    /** Retire — never delete. The last active owner cannot be retired. */
    deactivate: (input: UserIdInput) => Promise<Result<User>>
    reactivate: (input: UserIdInput) => Promise<Result<User>>
  }

  /**
   * THE TILL. The busiest screen in the shop, and the one that must never make the cashier wait.
   *
   * ── THE RENDERER SENDS INTENT. MAIN DECIDES THE MONEY. ─────────────────────────────────────────
   *
   * Look at what a cart line CANNOT carry: `net`, `taxAmount`, `gross`, `unitCost`, `at`. Main resolves
   * the price from the catalog, the tax from the product, the cost from the weighted average and the
   * time from its own clock, and FREEZES all of them onto the sale line. If the renderer could post its
   * own totals, a tampered renderer could sell a Rs 200,000 television for Rs 1 behind a perfectly
   * balanced journal, and every report in the app would agree that it happened. (shared/sales.ts.)
   *
   * The two exceptions are deliberate, permissioned and audited: an OPEN ITEM (there is no catalog row
   * to read a price from — that is what an open item IS) and a PRICE OVERRIDE.
   *
   * ── THE CART LIVES IN THE SCREEN, NOT IN THE DATABASE. ─────────────────────────────────────────
   *
   * `scan`, `addLine`, `updateLine` and `removeLine` write NOTHING. The Sell screen holds the cart in
   * React state and rings it up in one `complete()` call. A cart that lived as rows would be a database
   * write per keystroke on the hot path.
   *
   * ── HOW TO SHOW THE RUNNING TOTAL, WITHOUT REINVENTING THE MONEY ───────────────────────────────
   *
   * Do NOT write new arithmetic. Each line's net/tax/gross comes from `computeLineTax()` in
   * shared/tax.ts — the SAME pure function main freezes the line with, so the two cannot drift. And the
   * grand total with a cart discount is not a new formula either; it is the invariant the sale service
   * is property-tested against:
   *
   *     grandTotal === SUM(line.gross, before the cart discount) − cartDiscount     — exact, to the paisa.
   *
   * `complete()` returns the authoritative frozen sale regardless, so the screen is only ever
   * *predicting* what main will do — and predicting it with main's own functions.
   */
  sales: {
    /**
     * THE HOT PATH. One indexed lookup — the same two B-tree seeks whether the shop has 100 items or
     * 100,000. Resolves product barcodes AND pack barcodes: scanning the carton returns the carton's
     * price and `qtyM: 24000`, because stock is measured in base units and always has been.
     *
     * An unknown barcode is `{ ok: true, data: null }` — NOT an error. A loyalty card swiped at the
     * till is an everyday event, and the cashier gets "not found", not a red box.
     *
     * A carton with NO SELLING PRICE is refused: it carries the supplier's barcode so a delivery can be
     * booked in, and ringing it up would give away a free carton. (CLAUDE.md §4, Selling.)
     */
    scan: (input: ScanBarcodeInput) => Promise<Result<ScannedItem | null>>

    /**
     * Add a line. Pure — cart in, cart out, nothing written.
     *
     * Scanning the same tin twice makes it qty 2 rather than two rows — UNLESS the line carries a
     * discount, an override, a batch or a serial, which are paperwork and must not be silently folded
     * together. That rule lives in main so the screen and the receipt cannot disagree about it.
     */
    addLine: (input: CartAddLineInput) => Promise<Result<SaleLineInput[]>>
    /** Change a line in place: quantity, discount, override, serials. Not WHAT it is — that is a re-scan. */
    updateLine: (input: CartUpdateLineInput) => Promise<Result<SaleLineInput[]>>
    removeLine: (input: CartRemoveLineInput) => Promise<Result<SaleLineInput[]>>

    /**
     * WHICH of the shop's OWN offers would fire on this cart right now, and WHAT they would give — one
     * answer per line, in the same order, null where no offer matched (which is most lines).
     * (Migration 0018.)
     *
     * A LOOK, NOT A SALE. It writes nothing and decides nothing: `complete` resolves the offers again,
     * for itself, at the instant the money is taken. The Sell screen reads this so it can show
     * "Sunday special −Rs 20" on the line and the cashier can tell the customer why the price changed.
     *
     * MAIN COMPUTES THE DISCOUNT — through the very same `priceCart` that freezes the sale, which is
     * what stops the number on the screen and the number on the receipt from drifting apart. It takes
     * no date: the clock is main's.
     */
    previewPromotions: (
      input: PreviewPromotionsInput
    ) => Promise<Result<LinePromotionResult[]>>

    /**
     * PARK THE CART — the customer went back for the milk, and the queue is moving.
     *
     * NO INVOICE NUMBER, no stock movement, no journal. Nothing has happened yet, and that is exactly
     * what keeps the numbering gapless: a number is drawn only on completion.
     */
    hold: (input: HoldSaleInput) => Promise<Result<SaleDetail>>
    /** A price the shop offered, which may never become a sale. Also takes no number. (PLAN.md §2.) */
    saveQuote: (input: SaveQuoteInput) => Promise<Result<SaleDetail>>
    /**
     * Pick a parked cart back up. It comes back as CART LINES, re-priced from the catalog when it is
     * rung up — a cart held before this morning's price change is sold at this morning's price.
     */
    resume: (input: ResumeSaleInput) => Promise<Result<SaleLineInput[]>>
    /**
     * "Correct this invoice" — the lines of a VOIDED sale, to seed a corrected cart. The correction is
     * REVERSE + RE-ENTER: the wrong sale is voided (kept in history with its number and an internal
     * reason), then its items come back as cart lines here to be fixed and rung up as a NEW invoice.
     * Reuses the same `toCartLines` transform as `resume`; `complete()` re-prices and draws a new number.
     */
    correctionLines: (input: SaleGetInput) => Promise<Result<SaleLineInput[]>>
    /** The hold tray. Parked carts, or quotations. */
    listHeld: (input: ListHeldInput) => Promise<Result<SaleListItem[]>>
    /** Throw a parked cart away. Only 'held' and 'quote' rows are ever deleted; history is not. */
    discard: (input: DiscardSaleInput) => Promise<Result<boolean>>

    /**
     * RING IT UP — and then print, and then open the drawer.
     *
     * The sale is COMMITTED before a single byte reaches the printer: number drawn, prices frozen,
     * stock moved, journal balanced, payments written — all of it in ONE transaction, or none of it.
     *
     * SO A PRINTER JAM CANNOT LOSE A SALE. If the receipt does not print, this still returns
     * `{ ok: true }` with `print.printed === false` and a sentence to show the cashier. Show them a
     * warning and a "Print again" button — never a red error box, because the money DID go through.
     */
    complete: (input: CompleteSaleInput) => Promise<Result<CompleteSaleResponse>>

    /**
     * CANCEL A COMPLETED SALE. Supervisor-only, enforced in MAIN.
     *
     * It REVERSES: a contra journal is posted and the stock goes back at the cost it left at. It does
     * NOT delete, and the sale KEEPS its invoice number forever. A book that renumbers itself around a
     * cancellation cannot be audited. The reason code is required by the database itself.
     */
    void: (input: VoidSaleInput) => Promise<Result<SaleDetail>>

    /** The sales list — paginated and indexed. Assume years of trading at 1000+ sales a day. */
    list: (input: SaleListInput) => Promise<Result<PagedResult<SaleListItem>>>
    get: (input: SaleGetInput) => Promise<Result<SaleDetail>>
    /** The returns desk's first move: the number printed on the receipt in the customer's hand. */
    getByInvoiceNo: (input: SaleByInvoiceNoInput) => Promise<Result<SaleDetail>>

    /**
     * THE OFFER, AS DATA — the quote-shaped twin of `get`, for a screen that wants to show a quotation
     * before it prints one. A read: no number, no stock, no journal.
     *
     * It REFUSES anything that is not a quote. A completed sale gets a RECEIPT — an "offer" with a
     * validity date on money the shop has already banked is a document that says something untrue.
     */
    quotation: (input: SaleQuotationInput) => Promise<Result<QuotationData>>

    /**
     * What this customer already owes — read BEFORE taking a credit sale, so the cashier can see the
     * udhaar before adding to it. What happens when they are over their limit is the SETTING
     * `selling.creditLimit` (warn or block), enforced in MAIN.
     */
    outstandingCredit: (input: OutstandingCreditInput) => Promise<Result<number>>
  }

  /**
   * RETURNS — goods coming BACK, and the money that goes back with them.
   *
   * A return is the inverse of a sale and obeys the same disciplines. THE RENDERER SENDS INTENT, MAIN
   * DECIDES THE MONEY: a return line says WHICH sale line came back and HOW MANY — it does NOT say what
   * to refund. Main reads the FROZEN net/tax/cost off the original sale line, scales them to the returned
   * quantity, and freezes the result, so a tampered renderer cannot refund a Rs 200,000 television for
   * one rupee behind a balanced journal. The clock and the approver are MAIN's, never the renderer's.
   * (shared/returns.ts.)
   *
   * `create` is the ONLY write and is SUPERVISOR-ONLY ('sale.refund'), enforced in MAIN — the UI hiding
   * a button is a courtesy, not a control (CLAUDE.md §4). The three reads keep working on an expired
   * licence: an expired shop must still look a sale up, browse its returns and reprint a credit note. It
   * simply cannot refund a new one until it renews. (CLAUDE.md §6.)
   */
  returns: {
    /**
     * PROCESS A RETURN. Supervisor-only, enforced in MAIN. ONE transaction: the refund is frozen from
     * the original sale, the balanced journal posts, restocked lines come back at the cost they left at,
     * and it is audited with a reason code. Returns the frozen return, ready for the credit note.
     */
    create: (input: CreateReturnInput) => Promise<Result<ReturnDetail>>
    /**
     * THE RETURNS DESK'S FIRST MOVE: look a sale up — by its id, or by the invoice number printed on the
     * customer's receipt — and see, per line, what was sold, what has already come back, and what remains
     * returnable, with the frozen figures the picker needs to show what a refund is worth.
     */
    returnableLines: (input: ReturnableLinesInput) => Promise<Result<ReturnableSale>>
    /** The returns history — paginated and indexed. Manager-gated ('report.view'); assume years of trading. */
    list: (input: ListReturnsInput) => Promise<Result<PagedResult<ReturnListItem>>>
    /** One return, with its lines and a few joined labels — the return detail screen and the credit note. */
    get: (input: GetReturnInput) => Promise<Result<ReturnDetail>>
    /**
     * Print or save the A4 credit note for a return. Takes a RETURN ID — main builds the paper from
     * the frozen totals. `printed: false` / closed save dialog is not an error.
     */
    printInvoice: (input: ReturnPrintInvoiceInput) => Promise<Result<ReturnPrintOutcome>>
  }

  /**
   * THE PRINTER AND THE CASH DRAWER.
   *
   * `printReceipt` takes a SALE ID — never a receipt. Main reads the sale from the database and builds
   * the paper itself. A "print this ReceiptData" endpoint would let a tampered renderer print a receipt
   * for a sale that never happened, with any total it liked.
   *
   * Neither of these is blocked by an expired licence. Reprinting a receipt is an EXPORT, and opening
   * the till gets the shop its own cash out of its own box. Read-only mode stops NEW sales; it never
   * holds anything they already have hostage. (CLAUDE.md §6.)
   */
  printing: {
    /**
     * Print (or REPRINT) the receipt for a sale. A reprint is stamped DUPLICATE and is audit-logged —
     * "just print it again" is how one sale's receipt ends up in two customers' hands.
     *
     * `printed: false` is not an error. It means the paper did not come out; the sale is untouched.
     */
    printReceipt: (input: PrintReceiptInput) => Promise<Result<PrintOutcome>>
    /** Save the sale invoice as an A4 PDF (when the only USB printer is a Zebra for labels). */
    saveInvoicePdf: (input: SaveInvoicePdfInput) => Promise<Result<{ savedPath: string | null }>>

    /**
     * Print the QUOTATION for a quote — the offer, in the customer's hand.
     *
     * A DIFFERENT DOCUMENT FROM A RECEIPT, which is why it is a different call: it prints QUOTATION, its
     * validity date and "no payment has been received", and it carries no invoice number because a quote
     * has none. Main refuses to print a non-quote here.
     *
     * Not stamped and not audited: a reprinted OFFER is not a second receipt — there is no money and no
     * number to double-claim. `printed: false` is not an error; the quote is saved either way.
     */
    printQuotation: (input: PrintQuotationInput) => Promise<Result<PrintOutcome>>

    /**
     * A NO-SALE DRAWER OPEN — opening the till with no sale behind it.
     *
     * A CLASSIC THEFT VECTOR, and treated as one: it needs the `drawer.no_sale` permission (supervisor),
     * it needs a reason code from the `no_sale_reason` list, and it is ALWAYS audit-logged with who,
     * when and why — whether or not the drawer physically opened.
     */
    openDrawer: (input: OpenDrawerInput) => Promise<Result<DrawerOutcome>>

    /** The printers the OS can see, for the Settings dropdown. Owner picks; nobody types a name. */
    listPrinters: () => Promise<Result<PrinterInfo[]>>
  }

  /**
   * SHIFTS & THE CASH DRAWER — the till's trading day.
   *
   * A shift is a drawer session: a cashier opens it with a starting float, rings the day's sales and
   * refunds through it, records the drawer events that are NOT sales (a no-sale pop, petty cash in or
   * out, a drop to the safe), and at close COUNTS the drawer against what the books say should be there.
   * The over/short is the single most watched number in a shop.
   *
   * THE RENDERER SENDS INTENT; MAIN DECIDES THE MONEY. No input carries `expectedCash` or `variance` —
   * those are DERIVED in main from the shift's own documents and FROZEN at close, exactly as a sale line
   * freezes its net/tax. The clock is main's too: nothing here is timestamped by a caller.
   *
   * PERMISSIONS, enforced in MAIN (this interface is not a security boundary — hiding a button is a
   * courtesy, not a control):
   *   open / close / cashMovement  'shift.manage' (cashier). Running the till is a cashier's job; the
   *                                 control is the audit log and the variance, not a block. WRITES.
   *   current                      'sale.create' (cashier). A LIGHT READ the Sell screen leans on to know
   *                                 whether a drawer is open before it rings anything up.
   *   list / get                   'shift.view' (manager). The shift history and a historical Z-report.
   * Only the writes are blocked on an expired licence; every read keeps working. (CLAUDE.md §6.)
   */
  shifts: {
    /** OPEN a shift with a starting float. Refused while one is already open — one drawer, one session. */
    open: (input: OpenShiftInput) => Promise<Result<Shift>>
    /**
     * CLOSE the open shift by handing main the physically COUNTED cash. Main computes expected + variance,
     * freezes them onto the row together, and returns the shift with its frozen Z-report. Over/short is
     * RECORDED, never posted to the ledger — a miscount must not silently adjust GL Cash.
     */
    close: (input: CloseShiftInput) => Promise<Result<{ shift: Shift; zReport: ZReport }>>
    /** The one open shift (no close time yet), or null. The Sell screen's read to know a drawer is open. */
    current: () => Promise<Result<Shift | null>>
    /**
     * Record a drawer event that is NOT a sale: a no-sale pop, cash in, cash out, or a drop to the safe.
     * Posts the balanced journal (NONE for a no-sale, which moves no money). A no-sale and a pay-out each
     * REQUIRE a reason code from the owner's own list — the two theft vectors — and all are audited.
     */
    cashMovement: (input: CashMovementInput) => Promise<Result<CashMovement>>
    /** The shifts list — paginated and indexed, newest first. Assume a shift a day for years. */
    list: (input: ListShiftsInput) => Promise<Result<PagedResult<ShiftListItem>>>
    /** ONE shift with its cash movements and its Z-report — the shift detail screen. */
    get: (input: GetShiftInput) => Promise<Result<ShiftDetail>>
  }

  /**
   * REPORTS — the payoff. Nine reports, each read on screen and exportable to Excel or PDF.
   *
   * `params` is a discriminated union — `{ kind, ...that report's params }` — validated in MAIN. `get`
   * returns the TAGGED report data (`{ kind, data }`) so the screen can render the right shape.
   * `exportExcel` / `exportPdf` build the SAME report and let the owner choose where to save the file;
   * MAIN writes it and returns the saved path, or NULL if they closed the save dialog. The renderer
   * never names a path — it has no filesystem.
   *
   * ALL THREE ARE READS/EXPORTS, gated 'report.view' in MAIN and NEVER blocked by an expired licence: a
   * read-only shop must still run every report and get its numbers out. (CLAUDE.md §6.)
   */
  reports: {
    get: (params: ReportRequest) => Promise<Result<ReportPayload>>
    /** Returns the saved .xlsx path, or null if the owner closed the save dialog. */
    exportExcel: (params: ReportRequest) => Promise<Result<string | null>>
    /** Returns the saved .pdf path, or null if the owner closed the save dialog. */
    exportPdf: (params: ReportRequest) => Promise<Result<string | null>>
  }

  /**
   * EXPENSES — the shop's money going OUT on the NON-STOCK cost of running the place: rent, wages,
   * bills, transport, repairs. A purchase brings stock IN and re-averages its cost; an EXPENSE buys
   * none — it is a running cost that lands straight in the Profit & Loss, paid NOW from cash or bank
   * as ONE balanced journal (DR the category's expense account, CR the tender).
   *
   * THE RENDERER SENDS INTENT; MAIN DECIDES THE ACCOUNTS. The input says WHAT it was for
   * (categoryLookupId), HOW MUCH, and HOW it was paid (methodLookupId) — never a ledger account, and
   * never a userId (that is the authenticated session in MAIN). `create` is the only WRITE, gated
   * 'expense.manage' + assertWritable() in MAIN; `list` / `get` are 'expense.view' READS that keep
   * working on an expired licence — an expired shop can still browse and export what it spent.
   * (CLAUDE.md §6.) Permissions are enforced in MAIN, not by this interface (hiding a button is a
   * courtesy, not a control).
   */
  expenses: {
    /** Record an expense: writes the row and posts one balanced journal, in ONE transaction. Audited. */
    create: (input: CreateExpenseInput) => Promise<Result<ExpenseDetail>>
    /**
     * The expenses list — paginated and indexed, newest first. Filterable by date range and category.
     * Also carries `totalMinor` and the row count for the WHOLE filtered range, not just this page.
     */
    list: (input: ListExpensesInput) => Promise<Result<ExpenseList>>
    /** ONE expense in full — the row plus its category / method labels and who recorded it. */
    get: (input: GetExpenseInput) => Promise<Result<ExpenseDetail>>
  }

  /**
   * LOYALTY POINTS — what the shop owes its regulars (migration 0017).
   *
   * NO earn, NO redeem. Points are earned BY a sale and spent as a TENDER on one, so both ride inside
   * `sales.complete` (which takes `redeemPoints` — a POINT COUNT; MAIN decides what it is worth) and
   * are written in that sale's ONE transaction. A standalone endpoint would let a renderer mint or
   * spend a liability with no sale behind it.
   *
   * Everything here hides when `loyalty.enabled` is off — a shop that does not run loyalty never sees
   * it. That is a COURTESY, not a control: MAIN refuses a redemption when the scheme is off regardless
   * of what any screen shows (CLAUDE.md §4).
   */
  loyalty: {
    /**
     * ONE customer's points: the DERIVED balance (SUM of their movements — there is no stored column)
     * and what it is worth TODAY at the current redeem rate. Gated 'loyalty.view' (cashier) — the till
     * has to show a customer what they have.
     */
    balance: (input: LoyaltyBalanceInput) => Promise<Result<LoyaltyBalance>>
    /**
     * Their points STATEMENT — paginated, newest first, filterable by date: every promise made, spent,
     * expired or corrected, with who did it and why. A read; it still works on an expired licence.
     */
    history: (input: LoyaltyHistoryInput) => Promise<Result<PagedResult<LoyaltyMovementRow>>>
    /**
     * The OWNER's hand correction — signed: positive gives points (goodwill), negative takes them back.
     * Requires a reason from the live lookups('adjustment_reason') list and is audited. Owner only,
     * enforced in MAIN.
     */
    adjust: (input: AdjustPointsInput) => Promise<Result<LoyaltyMovementRow>>
  }

  /**
   * PROMOTIONS — the shop's OWN offers, applied automatically at the till (migration 0018).
   *
   * "Buy 2 get 1 free", "10% off Sunday", "Rs 50 off tea". A PROMOTION IS A LINE DISCOUNT: it invents
   * no new money, no journal leg and no money column. The engine computes a discount, `sales.complete`
   * writes it into the `line_discount` that has existed since migration 0007, and it travels the road
   * already proven — tax re-resolved on what is ACTUALLY paid, DR Discounts Given (4200, contra-income),
   * and frozen onto the line so a RETURN refunds what was really charged.
   *
   * THERE IS NO `apply`, AND THAT IS THE DESIGN — the same reasoning as loyalty's missing earn/redeem.
   * An offer is resolved inside `sales.complete`, in MAIN, against the offers live at the sale's own
   * instant. A renderer that could name its own promotion discount could sell at any price it liked.
   *
   * A cashier NEVER needs a supervisor's PIN to sell a promoted item: it is the shop's own standing
   * offer, already authorised by the manager who created it, so it is not measured against the
   * discount-approval threshold that guards a MANUAL discount. Enforced in MAIN (services/sales.ts).
   *
   * The writes are gated 'promotion.manage' (manager) + assertWritable(); the reads are
   * 'promotion.view' (cashier) and keep working on an expired licence — an expired shop still reads its
   * own books (CLAUDE.md §6). Permissions are enforced in MAIN, not by this interface.
   */
  promotions: {
    /** Create an offer. It is ON immediately, and applies to NOTHING until `setRules`. Audited. */
    create: (input: CreatePromotionInput) => Promise<Result<PromotionDetail>>
    /**
     * Edit an offer. Only the editable fields — `isActive` and the rules are deliberately absent, so an
     * edit can never silently switch an offer back on or wipe what it applies to (trap #18). A change
     * never rewrites history: old sales carry a FROZEN name and a FROZEN discount.
     */
    update: (input: UpdatePromotionInput) => Promise<Result<PromotionDetail>>
    /** Switch an offer OFF. NEVER a delete — last March's sales must still explain themselves. */
    deactivate: (input: DeactivatePromotionInput) => Promise<Result<PromotionDetail>>
    /**
     * Set WHAT an offer applies to — the whole set, replacing whatever was there. An EMPTY list is
     * legal and means the offer fires on NOTHING: clearing the rules stops it dead rather than
     * accidentally applying it shop-wide.
     */
    setRules: (input: SetPromotionRulesInput) => Promise<Result<PromotionRule[]>>
    /**
     * The offers list — paginated and indexed, ordered the way the engine resolves them (priority, then
     * id), so the screen shows them in the order they would actually fire.
     */
    list: (input: ListPromotionsInput) => Promise<Result<PromotionList>>
    /** ONE offer, with its rules. */
    get: (input: GetPromotionInput) => Promise<Result<PromotionDetail>>
    /** What ONE offer applies to. An empty list is the honest answer that it applies to nothing. */
    rules: (input: ListPromotionRulesInput) => Promise<Result<PromotionRule[]>>
    /**
     * The offers running RIGHT NOW, with their rules — what the Sell screen reads to tell the customer
     * WHY a price changed. It takes NO date: the clock is MAIN's, and today is the only day that can be
     * sold. It reports which offers exist, never what a given line is worth — MAIN decides the money.
     */
    active: () => Promise<Result<PromotionDetail[]>>
  }

  /**
   * CLOSING THE MONTH — the period lock.
   *
   * The lock is not new: `ledger.assertPeriodOpen` has refused every journal dated in a locked month
   * since migration 0002, and every stock movement since. What was missing was a way to reach it. Lock
   * March and nothing new can be dated in March — no sale, no return, no purchase, no expense, no stock
   * adjustment. April is untouched.
   *
   * `lock` / `unlock` are OWNER-only ('period.manage') + assertWritable(), and BOTH are audited in MAIN.
   * `list` is a read and keeps working on an expired licence (CLAUDE.md §6). Neither write takes a user
   * or a date: MAIN stamps the actor from the session and reads its own clock.
   */
  periods: {
    /** The last N months (default 24), newest first — status, who locked it, and how many journals are in it. */
    list: (input?: ListPeriodsInput) => Promise<Result<PeriodRow[]>>
    /**
     * CLOSE A MONTH. Refuses a future month — there is nothing in it to freeze, and locking one silently
     * stops the till the day it arrives. Locking an already-locked month is a no-op, not an error.
     */
    lock: (input: LockPeriodInput) => Promise<Result<PeriodRow>>
    /**
     * REOPEN A CLOSED MONTH. The act to watch: it is how a reported figure changes after the fact. The
     * audit log records who, which month, when, and how many journals were sitting in it.
     */
    unlock: (input: UnlockPeriodInput) => Promise<Result<PeriodRow>>
  }

  /**
   * THE STOCK TAKE — the counting sheet. The shop counts its shelves; the books are corrected to match.
   *
   * THE DOCUMENT WRAPS THE ENGINE: `apply` calls `stock.adjust()` once per varying line — the same
   * engine a hand adjustment uses, which appends the movement, keeps the weighted average honest and
   * posts the balanced journal. No second path to stock, no new accounting.
   *
   * A LINE CARRIES A PRODUCT AND A COUNT, and nothing else. It cannot send the expected figure, the
   * variance, the cost, a date or a user — MAIN reads what the books expect at that instant and freezes
   * all of it. A renderer that could name the expected figure could name its own variance.
   *
   * Writes are 'stockTake.manage' (manager) + assertWritable(); reads are 'stockTake.view'
   * (supervisor) and keep working on an expired licence. Enforced in MAIN, not by this interface.
   */
  stockTake: {
    /** Open a sheet. Dated and stamped with the actor in MAIN. */
    create: (input?: CreateStockTakeInput) => Promise<Result<StockTakeDetail>>
    /**
     * Record what was counted for ONE product. Counting the same product again UPDATES the line and
     * RE-freezes what the books expect — it is a correction, not a second opinion.
     */
    setCount: (input: SetCountInput) => Promise<Result<StockTakeLineRow>>
    /** Key a whole shelf in one go. One transaction — a half-saved shelf is a shelf nobody trusts. */
    addLines: (input: AddStockTakeLinesInput) => Promise<Result<StockTakeDetail>>
    /** Take a line off a sheet that has not been applied. */
    removeLine: (input: RemoveStockTakeLineInput) => Promise<Result<StockTakeDetail>>
    /** Counting finished, waiting to be applied. A soft gate: more counts may still be keyed. */
    markCounted: (input: StockTakeIdInput) => Promise<Result<StockTakeDetail>>
    /**
     * APPLY THE SHEET — one `stock.adjust` per VARYING line, in ONE transaction. A zero-variance line
     * posts nothing. Applying twice is refused. Audited with the variance total: a big one is a theft
     * signal.
     */
    apply: (input: ApplyStockTakeInput) => Promise<Result<ApplyStockTakeResult>>
    /** Abandon a sheet. It is marked cancelled and KEPT — never deleted. An abandoned sheet is evidence. */
    cancel: (input: CancelStockTakeInput) => Promise<Result<StockTakeDetail>>
    /** The sheets, newest first — paginated, always. */
    list: (input?: ListStockTakesInput) => Promise<Result<PagedResult<StockTakeRow>>>
    /** ONE sheet, with its lines and their variances. */
    get: (input: StockTakeIdInput) => Promise<Result<StockTakeDetail>>
  }
}
