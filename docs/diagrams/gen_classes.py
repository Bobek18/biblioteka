"""Генерує DOT-діаграми класів (повну та фрагменти по патернах). Запуск: python gen_classes.py && dot ..."""
COL = {'Singleton':'#f6c6d6','Factory Method':'#d9b38c','Strategy':'#bfe0f5','Decorator':'#c9e8c3','State':'#e3d3f3',
 'Observer':'#b8e6d4','Builder':'#fbd3a5','Template Method':'#fff2a8','Facade':'#f3b9b0','domain':'#f4f1ea','repo':'#e8e8e8','ctrl':'#e2e7ee'}
K = {}
def C(i,t,a,m,p,st=None): K[i]=(t,st,a,m,p)
C('Book','Book',['id: int','title: string','author: string','genre_id: int','value_class: enum','deposit: decimal','daily_rate: decimal'],[],'domain','entity')
C('Copy','Copy',['id: int','book_id: int','inventory_no: string','status: available|issued|damaged|written_off'],[],'domain','entity')
C('Genre','Genre',['id: int','name: string'],[],'domain','entity')
C('Reader','Reader',['id: int','last_name, first_name, middle_name','address: string','phone: string','category_code: string'],[],'domain','entity')
C('ReaderCategory','ReaderCategory',['code: string','name: string','discount_pct: decimal','max_books: int'],[],'domain','entity')
C('Loan','Loan',['id: int','copy_id, reader_id','issue_date, expected_return','actual_return','status','deposit_paid, rental_cost','discount_amount, fine_amount'],[],'domain','entity')
C('Fine','Fine',['loan_id: int','type: overdue|damage_minor|damage_major|lost','amount: decimal'],[],'domain','entity')
C('Transaction','Transaction',['type: deposit_in|deposit_out|rental|fine','amount: decimal','created_at'],[],'domain','entity')
C('User','User',['email: string','password_hash','role: admin|librarian|reader','reader_id: int'],[],'domain','entity')
C('Database','Database',['-$instance: Database','connection'],['+$getInstance(): Database','+transaction(fn)','+prepare(sql)'],'Singleton','Singleton')
C('LoanService','LoanService',['-events: EventBus'],['+quote(bookId, readerId, days)','+issue(...): Loan','+extend(loanId, days)','+previewReturn(loanId, opts)','+returnBook(loanId, opts)','+markLost(loanId)','+checkOverdue(): int','-buildCharge(...): Charge'],'Facade','Facade')
C('TermPricingStrategy','TermPricingStrategy',['coefficient: number'],['+calculate(dailyRate, days)'],'Strategy','abstract Strategy')
C('ShortTermPricing','ShortTermPricing',[],['+calculate()'],'Strategy')
C('MediumTermPricing','MediumTermPricing',[],['+calculate()'],'Strategy')
C('LongTermPricing','LongTermPricing',[],['+calculate()'],'Strategy')
C('DiscountStrategy','DiscountStrategy',['percent: number'],['+apply(rentalCost, ctx): number'],'Strategy','abstract Strategy')
C('NoDiscount','NoDiscount',[],['+apply()'],'Strategy')
C('StudentDiscount','StudentDiscount',[],['+apply()'],'Strategy')
C('PensionerDiscount','PensionerDiscount',[],['+apply()'],'Strategy')
C('PrivilegedDiscount','PrivilegedDiscount',[],['+apply()'],'Strategy')
C('TermPricingFactory','TermPricingFactory',['shortMax, mediumMax'],['+create(days): TermPricingStrategy'],'Factory Method','Factory')
C('DiscountFactory','DiscountFactory',['-$registry'],['+$create(code, pct): DiscountStrategy','+$register(code, cls)'],'Factory Method','Factory')
C('Charge','Charge',[],['+calculate(): {total, lines}'],'Decorator','abstract Component')
C('BaseRentalCharge','BaseRentalCharge',['dailyRate, days','strategy: TermPricingStrategy'],['+calculate()'],'Decorator','ConcreteComponent')
C('ChargeDecorator','ChargeDecorator',['wrapped: Charge'],['+calculate()'],'Decorator','Decorator')
C('OverdueFineDecorator','OverdueFineDecorator',['overdueDays, multiplier'],['+calculate()'],'Decorator')
C('DamageFineDecorator','DamageFineDecorator',['damageType, percent'],['+calculate()'],'Decorator')
C('DiscountDecorator','DiscountDecorator',['discount: DiscountStrategy'],['+calculate()'],'Decorator')
C('LoanState','LoanState',['loan'],['+canReturn()','+canExtend()','+canMarkLost()','+assert(action)'],'State','abstract State')
C('ActiveState','ActiveState',[],['return, extend, lost'],'State')
C('OverdueState','OverdueState',[],['return, lost'],'State')
C('ReturnedState','ReturnedState',[],['—'],'State')
C('LostState','LostState',[],['—'],'State')
C('EventBus','EventBus',['-$instance','-observers: Map'],['+subscribe(event, obs)','+unsubscribe(event, obs)','+publish(event, payload)'],'Observer','Subject')
C('Observer','Observer',[],['+update(event, payload)'],'Observer','interface')
C('ReaderNotificationObserver','ReaderNotificationObserver',[],['+update()'],'Observer')
C('AuditLogObserver','AuditLogObserver',[],['+update()'],'Observer')
C('BaseReport','BaseReport',['params'],['+generate(): Report  «template»','#fetchData()','#transform(rows)','#describe(builder)','#summarize(builder, rows)'],'Template Method','abstract')
C('BookFundReport','BookFundReport',[],['#fetchData()','#describe()','#summarize()'],'Template Method')
C('IssuedBooksReport','IssuedBooksReport',[],['#fetchData()','#transform()','#summarize()'],'Template Method')
C('FinancialReport','FinancialReport',[],['#fetchData()','#transform()','#summarize()'],'Template Method')
C('ReportBuilder','ReportBuilder',['-parts'],['+setTitle()','+setPeriod()','+addColumn()','+addRows()','+addSummary()','+addNote()','+build(): Report'],'Builder','Builder')
C('Report','Report',['title, columns, rows','summary, notes'],[],'Builder','Product')
C('CatalogService','CatalogService',[],['+listBooks()','+createBook()','+addCopy()','+updateCopy()'],'ctrl','service')
C('ReaderService','ReaderService',[],['+list()','+create()','+updateCategory()'],'ctrl','service')
C('ReportService','ReportService',[],['+generate(code, params): Report'],'ctrl','service')
C('BaseRepository','BaseRepository',['table, columns'],['+findById()','+findAll()','+create()','+update()','+delete()'],'repo','Repository')
C('Controllers','REST Controllers',[],['books, readers, loans','reports, settings, auth'],'ctrl','GRASP Controller')

INH=[('ShortTermPricing','TermPricingStrategy'),('MediumTermPricing','TermPricingStrategy'),('LongTermPricing','TermPricingStrategy'),
 ('NoDiscount','DiscountStrategy'),('StudentDiscount','DiscountStrategy'),('PensionerDiscount','DiscountStrategy'),('PrivilegedDiscount','DiscountStrategy'),
 ('BaseRentalCharge','Charge'),('ChargeDecorator','Charge'),('OverdueFineDecorator','ChargeDecorator'),('DamageFineDecorator','ChargeDecorator'),('DiscountDecorator','ChargeDecorator'),
 ('ActiveState','LoanState'),('OverdueState','LoanState'),('ReturnedState','LoanState'),('LostState','LoanState'),
 ('ReaderNotificationObserver','Observer'),('AuditLogObserver','Observer'),
 ('BookFundReport','BaseReport'),('IssuedBooksReport','BaseReport'),('FinancialReport','BaseReport')]
ASSOC=[('Copy','Book','*','1'),('Book','Genre','*','1'),('Reader','ReaderCategory','*','1'),('Loan','Copy','*','1'),('Loan','Reader','*','1'),('Fine','Loan','*','1'),('Transaction','Loan','*','0..1'),('User','Reader','0..1','0..1')]
DEP=[('LoanService','TermPricingFactory','створює'),('LoanService','DiscountFactory','створює'),('LoanService','Charge','будує ланцюжок'),('LoanService','LoanState','перевіряє стан'),
 ('LoanService','EventBus','publish'),('LoanService','BaseRepository','використовує'),('TermPricingFactory','TermPricingStrategy','«create»'),('DiscountFactory','DiscountStrategy','«create»'),
 ('BaseRentalCharge','TermPricingStrategy','використовує'),('DiscountDecorator','DiscountStrategy','використовує'),('EventBus','Observer','notify *'),('ReaderNotificationObserver','Database',''),
 ('BaseReport','ReportBuilder','використовує'),('ReportBuilder','Report','«create»'),('BaseReport','Database',''),('BaseRepository','Database',''),
 ('ReportService','BaseReport',''),('Controllers','LoanService',''),('Controllers','CatalogService',''),('Controllers','ReaderService',''),('Controllers','ReportService',''),('BaseRepository','Loan','мапить таблиці')]

def esc(s): return s.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
def node(i):
    t,st,a,m,p=K[i]; col=COL[p]
    head=(f'<FONT POINT-SIZE="8">«{esc(st)}»</FONT><BR/>' if st else '')+f'<B>{esc(t)}</B>'
    rows=f'<TR><TD BGCOLOR="{col}">{head}</TD></TR><TR><TD ALIGN="LEFT" BALIGN="LEFT">'+('<BR/>'.join(map(esc,a)) or ' ')+'</TD></TR>'
    if p!='domain': rows+='<TR><TD ALIGN="LEFT" BALIGN="LEFT">'+('<BR/>'.join(map(esc,m)) or ' ')+'</TD></TR>'
    return f'{i} [label=<<TABLE BORDER="1" CELLBORDER="1" CELLSPACING="0" CELLPADDING="4" BGCOLOR="white" COLOR="#555555">{rows}</TABLE>>];'
def legend(keys):
    s='<TABLE BORDER="1" CELLBORDER="0" CELLSPACING="2" CELLPADDING="3" COLOR="#555555"><TR><TD COLSPAN="2"><B>Позначення</B></TD></TR>'
    names={'domain':'Доменні сутності (таблиці БД)','ctrl':'Сервіси / контролери','repo':'Repository'}
    for k in keys: s+=f'<TR><TD BGCOLOR="{COL[k]}" WIDTH="22"> </TD><TD ALIGN="LEFT">{names.get(k,k)}</TD></TR>'
    return f'legend [label=<{s}</TABLE>>];'
def build(name,title,ids,rankdir='TB',extra=''):
    ids=set(ids)
    out=['digraph G {',f'graph [rankdir={rankdir}, splines=ortho, nodesep=0.35, ranksep=0.6, fontname="DejaVu Sans", pad=0.3, label="{title}", labelloc=t, fontsize=18];',
         'node [shape=plain, fontname="DejaVu Sans", fontsize=10];','edge [fontname="DejaVu Sans", fontsize=9, color="#444444"];']
    out+= [node(i) for i in K if i in ids]
    out+= [f'{a} -> {b} [arrowhead=empty];' for a,b in INH if a in ids and b in ids]
    out+= [f'{a} -> {b} [arrowhead=none, taillabel="{x}", headlabel="{y}"];' for a,b,x,y in ASSOC if a in ids and b in ids]
    out+= [f'{a} -> {b} [style=dashed, arrowhead=vee, xlabel="{l}"];' for a,b,l in DEP if a in ids and b in ids]
    if 'ChargeDecorator' in ids: out.append('ChargeDecorator -> Charge [dir=back, arrowtail=odiamond, xlabel="wrapped"];')
    pats=[]
    for i in K:
        if i in ids and K[i][4] not in pats: pats.append(K[i][4])
    out.append(legend(pats)); out.append(extra); out.append('}')
    open(f'{name}.dot','w').write('\n'.join(out))

build('classes','Діаграма класів системи «Бібліотека» з позначенням GoF-патернів', K.keys())
build('classes_domain','Модель предметної області (сутності БД)',['Book','Copy','Genre','Reader','ReaderCategory','Loan','Fine','Transaction','User'],'LR')
build('classes_pricing','Розрахунок вартості: Facade + Factory Method + Strategy + Decorator + State',
  ['LoanService','TermPricingFactory','DiscountFactory','TermPricingStrategy','ShortTermPricing','MediumTermPricing','LongTermPricing','DiscountStrategy','NoDiscount','StudentDiscount','PensionerDiscount','PrivilegedDiscount',
   'Charge','BaseRentalCharge','ChargeDecorator','OverdueFineDecorator','DamageFineDecorator','DiscountDecorator','LoanState','ActiveState','OverdueState','ReturnedState','LostState'])
build('classes_infra','Інфраструктура: Singleton, Observer, Template Method, Builder, шари застосунку',
  ['Database','EventBus','Observer','ReaderNotificationObserver','AuditLogObserver','BaseReport','BookFundReport','IssuedBooksReport','FinancialReport','ReportBuilder','Report',
   'ReportService','BaseRepository','Controllers','LoanService','CatalogService','ReaderService'])
