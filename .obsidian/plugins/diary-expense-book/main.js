const { Plugin, MarkdownRenderChild, Modal, Notice, getIcon } = require('obsidian');

const dayPath = /^00\.I\/日记\/(\d{4})\/(\d{2})\/(\1-\2-\d{2})\.md$/;
const reportPath = /^00\.I\/复盘\/月报\/(\d{4}-\d{2})\.md$/;
const recordsPath = '00.I/消费记录.md';
const symbols = {吃饭:'utensils',零食:'cookie',饮品:'cup-soda',娱乐:'gamepad-2',出行:'train-front',居住:'house',购物:'shopping-bag',其他:'ellipsis'};
const palette = {吃饭:'green',零食:'orange',饮品:'cyan',娱乐:'purple',出行:'blue',居住:'yellow',购物:'pink',其他:'muted'};

// All recorded amounts and totals in this ledger are integer cents.
function cashOutlay(row) {
  if (row.stored) return row.stored.paid ?? 0;
  if (!row.prepaid) return row.cents;
  const {paid, extra, rechargedToday} = row.prepaid;
  return extra + (rechargedToday === true ? paid : 0);
}
function storedUse(row) {
  return row.stored?.used ?? row.prepaid?.used ?? 0;
}
function normalizedName(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu, '');
}
function searchRank(value, keyword) {
  const name = normalizedName(value);
  const query = normalizedName(keyword);
  if (!query || name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.includes(query)) return 2;
  const projectQuery = query.replace(/(?:消费|充值|核销|上机|上网)$/u, '');
  if (projectQuery && projectQuery !== query) {
    const rank = searchRank(value, projectQuery);
    if (rank >= 0) return rank + 1;
  }
  let index = 0;
  for (const letter of query) {
    index = name.indexOf(letter, index);
    if (index === -1) return -1;
    index += letter.length;
  }
  return 3;
}
function projectName(row) {
  return row.prepaid ? row.item.trim().replace(/(?:充值|上机|上网|消费|核销)$/u, '').trim() || row.item.trim() : row.item.trim();
}
function projectHistory(days, onBalance) {
  const projects = new Map();
  let missingDay = false;
  for (const day of days) {
    if (day.error) {
      missingDay = true;
      for (const project of projects.values()) project.balance = null;
      continue;
    }
    for (const row of day.rows) {
      if (!row.prepaid && !row.stored) continue;
      const name = projectName(row);
      const key = normalizedName(name) || name;
      const prior = projects.get(key);
      const balance = prior ? prior.balance : (missingDay ? null : 0);
      const next = balanceAfter(row, balance, prior !== undefined);
      projects.set(key, {name, category:row.category, date:row.date, balance:next});
      onBalance(row, next);
    }
  }
  return projects;
}
function balanceAfter(row, balance, hasHistory) {
  const payment = row.stored ?? row.prepaid;
  if (payment.type === 'balance') return payment.balance;
  const recharge = payment.type === 'recharge' || payment.rechargedToday === true;
  // Older rows can refer to funding that never had its own dated entry.
  if (balance === null || (row.prepaid && payment.rechargedToday === undefined)
    || (!hasHistory && !recharge)) return null;
  const next = balance + (recharge ? payment.credit : 0) - payment.used;
  return next >= 0 && Number.isSafeInteger(next) ? next : null;
}
function paymentDetails(row) {
  if (row.stored?.type === 'balance') return [];
  const item = projectName(row);
  const base = {item, category:row.category, date:row.date, cash:0, used:0};
  if (!row.stored && !row.prepaid) return [{...base, kind:'付款', cash:row.cents}];
  const payment = row.stored ?? row.prepaid;
  const details = [];
  if (row.stored?.type === 'recharge' || row.prepaid?.rechargedToday === true) {
    details.push({...base, kind:'充值', cash:payment.paid, note:'到账 '+money(payment.credit)});
  } else if (row.prepaid?.rechargedToday === undefined && row.prepaid && payment.paid > 0) {
    details.push({...base, kind:'充值待核对', note:'原记录实付 '+money(payment.paid)+'，付款日期待核对'});
  }
  if (payment.used > 0) details.push({...base, kind:'核销', used:payment.used});
  if (row.prepaid?.extra) details.push({...base, kind:'另付', cash:payment.extra, note:payment.extraItem});
  if (!details.length) details.push({...base, kind:'储值记录'});
  return details;
}
function validPayment(row) {
  const amount = n => Number.isSafeInteger(n) && n >= 0 && n < 1e11;
  if (row.stored !== undefined) {
    const payment = row.stored;
    if (!payment || row.cents !== undefined || row.prepaid !== undefined) return false;
    if (payment.type === 'balance') return amount(payment.balance)
      && payment.used === undefined && payment.paid === undefined && payment.credit === undefined;
    if (!amount(payment.used)) return false;
    if (payment.type === 'recharge') return amount(payment.paid) && amount(payment.credit) && payment.credit > 0;
    return payment.type === 'redeem' && payment.used > 0 && payment.paid === undefined && payment.credit === undefined;
  }
  if (!row.prepaid) return amount(row.cents) && row.cents > 0;
  const p = row.prepaid;
  return row.cents === undefined && [p.paid,p.credit,p.used,p.extra].every(amount)
    && p.credit > 0 && p.used <= p.credit && typeof p.extraItem === 'string'
    && (p.rechargedToday === undefined || typeof p.rechargedToday === 'boolean')
    && p.extraItem.length <= 80 && (!p.extra || p.extraItem.trim().length > 0);
}
function money(cents) {
  return '¥' + (cents / 100).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
}

const categories = ['吃饭','零食','饮品','娱乐','出行','居住','购物','其他'];
const blockPattern = /^(```diary-expenses\r?\n)([\s\S]*?)(^```[ \t]*\r?$)/gm;

function valid(row, day) {
  return row && typeof row.id === 'string' && /^[a-zA-Z0-9-]{1,64}$/.test(row.id) &&
    typeof row.item === 'string' && row.item.trim() && row.item.length <= 80 &&
    categories.includes(row.category) && row.date === day &&
    validPayment(row);
}
function readBlock(text, day) {
  const matches = [...text.matchAll(blockPattern)];
  if (matches.length !== 1) throw Error('当日日记需要保留一个记账区。');
  const block = matches[0];
  const rows = block[2].trim() ? block[2].trim().split(/\r?\n/).map(line => JSON.parse(line)) : [];
  if (!rows.every(row => valid(row, day)) || new Set(rows.map(r => r.id)).size !== rows.length)
    throw Error('已有明细的格式需要检查。');
  return {block, rows};
}
function writeEntry(text, entry, previous, day) {
  if (!valid(entry, day)) throw Error('请检查项目、类别和金额。');
  const {block, rows} = readBlock(text, day);
  const index = rows.findIndex(r => r.id === entry.id);
  if (JSON.stringify(rows[index]) === JSON.stringify(entry)) return text;
  if (previous) {
    if (JSON.stringify(rows[index]) !== JSON.stringify(previous)) throw Error('这笔明细已有变更，请重新打开再修改。');
    rows[index] = entry;
  } else if (index === -1) rows.push(entry);
  else throw Error('记录编号重复，请重新录入。');
  return replaceRows(text, block, rows);
}
function deleteEntry(text, entry, day) {
  if (!valid(entry, day) || entry.stored?.type === 'balance') throw Error('无法删除这笔消费记录。');
  const {block, rows} = readBlock(text, day);
  const index = rows.findIndex(row => row.id === entry.id);
  if (index === -1) return text;
  if (JSON.stringify(rows[index]) !== JSON.stringify(entry)) {
    throw Error('这笔明细已有变更，请重新打开再删除。');
  }
  rows.splice(index, 1);
  return replaceRows(text, block, rows);
}
function replaceRows(text, block, rows) {
  const nl = block[1].endsWith('\r\n') ? '\r\n' : '\n';
  const body = rows.length ? rows.map(r => JSON.stringify(r)).join(nl) + nl : '';
  const start = block.index + block[1].length;
  return text.slice(0,start) + body + text.slice(start + block[2].length);
}

class ExpenseLedger {
  constructor(vault) {
    this.vault = vault;
    this.days = new Map();
  }
  read(file) {
    if (!this.days.has(file.path)) {
      const day = file.basename;
      const pending = this.vault.cachedRead(file).then(text => {
        if (!/^```diary-expenses\r?$/m.test(text)) return {date:day, rows:[]};
        return {date:day, rows:readBlock(text, day).rows};
      }).catch(() => ({date:day, rows:[], error:day+' 的记账明细需要检查。'}));
      this.days.set(file.path, pending);
    }
    return this.days.get(file.path);
  }
  readDays(month) {
    const files = this.vault.getMarkdownFiles().filter(file => {
      const day = dayPath.exec(file.path)?.[3];
      return day && (!month || day.startsWith(month));
    });
    files.sort((a,b) => a.basename.localeCompare(b.basename));
    return Promise.all(files.map(file => this.read(file)));
  }
  async snapshot(month, day) {
    const days = await this.readDays(day ? undefined : month);
    const monthDays = day ? days.filter(entry => entry.date.startsWith(month)) : days;
    const problem = monthDays.find(entry => entry.error && (!day || entry.date === day));
    if (problem) throw Error(problem.error);
    const rows = monthDays.flatMap(day => day.rows);
    if (!day) return {rows};
    const balances = {};
    const history = projectHistory(days, (row, amount) => {
      if (row.date === day) balances[row.id] = amount;
    });
    const projects = [...history.values()].sort((a,b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name,'zh-CN'));
    return {rows, monthIncomplete:monthDays.some(entry => entry.error), projects, balances};
  }
}
function watchDays(view, vault, month, refresh) {
  let timer;
  const changed = (file, oldPath) => {
    if (![file.path,oldPath].some(path => {
      const day = typeof path === 'string' && dayPath.exec(path)?.[3];
      return day && (!month || day.startsWith(month));
    })) return;
    clearTimeout(timer);
    timer = setTimeout(refresh, 80);
  };
  for (const name of ['create','modify','delete','rename']) view.registerEvent(vault.on(name,changed));
  view.register(() => clearTimeout(timer));
}

class BookView extends MarkdownRenderChild {
  constructor(el, plugin, file, page) {
    super(el); Object.assign(this, {plugin, file, page});
  }
  onload() {
    const day = this.file.basename;
    const month = day.slice(0,7);
    const vault = this.plugin.app.vault;
    const ledger = this.plugin.ledger;
    const frame = this.containerEl.createEl('iframe');
    frame.title = '今日开支记账本';
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.style.cssText = 'width:100%;height:54px;border:0;display:block;max-width:100%';
    const win = frame.ownerDocument.defaultView;
    const syncTheme = () => {
      const style = win.getComputedStyle(this.containerEl);
      const tokens = {};
      for (const name of ['background-primary', 'background-secondary', 'background-modifier-border',
        'text-normal', 'text-muted', 'text-accent', 'interactive-accent', 'text-on-accent',
        'font-text', 'font-interface', 'font-text-size', 'text-error']) {
        const value = style.getPropertyValue('--' + name).trim();
        if (value) tokens[name] = value;
      }
      frame.contentWindow?.postMessage({
        channel: 'diary-expenses', type: 'theme', tokens,
        dark: frame.ownerDocument.body.classList.contains('theme-dark')
      }, '*');
    };
    this.registerEvent(this.plugin.app.workspace.on('css-change', syncTheme));
    let revision = 0;
    const refresh = async () => {
      const current = ++revision;
      try {
        const snapshot = await ledger.snapshot(month, day);
        if (current === revision) frame.contentWindow?.postMessage({channel:'diary-expenses',type:'update',...snapshot,day},'*');
      } catch (e) {
        if (current === revision) frame.contentWindow?.postMessage({channel:'diary-expenses',type:'update',error:e.message},'*');
      }
    };
    watchDays(this, vault, null, refresh);
    this.registerDomEvent(win, 'message', async event => {
      if (event.source !== frame.contentWindow || dayPath.exec(this.file.path)?.[3] !== day) return;
      const msg = event.data;
      if (!msg || msg.channel !== 'diary-expenses') return;
      if (msg.type === 'size') {
        if (Number.isFinite(msg.height)) frame.style.height = Math.min(6000, Math.max(44, msg.height)) + 'px';
        return;
      }
      const reply = data => frame.contentWindow?.postMessage({channel:'diary-expenses',request:msg.request,...data}, '*');
      try {
        let deleted;
        if (msg.type === 'save') {
          revision++;
          await vault.process(this.file, text => writeEntry(text, msg.entry, msg.previous, day));
          ledger.days.delete(this.file.path);
        } else if (msg.type === 'delete') {
          if (msg.entry?.date !== day) throw Error('只能删除当日日记中的记录。');
          deleted = await this.plugin.removeExpense(msg.entry);
          if (!deleted) {
            reply({deleted});
            return;
          }
        } else if (msg.type === 'load') syncTheme();
        else return;
        const snapshot = await ledger.snapshot(month, day);
        reply({...snapshot,day,deleted});
      } catch (error) { reply({error:error.message}); }
    });
    frame.srcdoc = this.page;
  }
}

function confirmDeletion(app, entry) {
  return new Promise(resolve => {
    const modal = new Modal(app);
    modal.titleEl.setText('删除这笔记录？');
    modal.contentEl.createEl('p',{text:entry.date+' · '+entry.item});
    const parts = paymentDetails(entry).map(row => {
      const amount = row.used || row.cash;
      return amount ? row.kind+' '+money(amount) : row.kind;
    }).join('、');
    modal.contentEl.createEl('p',{text:'将从当日日记删除整笔记录（'+parts+'），相关金额会重新计算。'});
    const actions = modal.contentEl.createDiv({cls:'modal-button-container'});
    const cancel = actions.createEl('button',{text:'取消',attr:{type:'button'}});
    const remove = actions.createEl('button',{text:'删除整笔',cls:'mod-warning',attr:{type:'button'}});
    let confirmed = false;
    modal.onClose = () => resolve(confirmed);
    cancel.onclick = () => modal.close();
    remove.onclick = () => {
      confirmed = true;
      modal.close();
    };
    modal.open();
    cancel.focus();
  });
}

module.exports = class ExpenseBook extends Plugin {
  async removeExpense(entry) {
    const date = entry?.date;
    if (typeof date !== 'string' || !valid(entry, date) || entry.stored?.type === 'balance') {
      throw Error('无法删除这笔消费记录。');
    }
    const path = '00.I/日记/'+date.slice(0,4)+'/'+date.slice(5,7)+'/'+date+'.md';
    if (dayPath.exec(path)?.[3] !== date) throw Error('无法定位当日日记。');
    if (!await confirmDeletion(this.app, entry)) return false;
    const file = this.app.vault.getAbstractFileByPath(path);
    if (file?.extension !== 'md') throw Error('找不到当日日记。');
    await this.app.vault.process(file, text => deleteEntry(text, entry, date));
    this.ledger.days.delete(path);
    return true;
  }
  async onload() {
    const vault = this.app.vault;
    this.ledger = new ExpenseLedger(vault);
    const invalidate = (file, oldPath) => {
      this.ledger.days.delete(file.path);
      if (oldPath) this.ledger.days.delete(oldPath);
    };
    for (const event of ['create','modify','delete','rename']) this.registerEvent(vault.on(event,invalidate));
    const icons = Object.fromEntries(Object.entries(symbols).map(([name,id]) =>
      [name,(getIcon(id) || getIcon('circle'))?.outerHTML || '']));
    const page = (await this.app.vault.adapter.read(this.manifest.dir + '/panel.html'))
      .replace('/* LEDGER_FUNCTIONS */', () => [
        cashOutlay, storedUse, normalizedName, searchRank, projectName, paymentDetails, money
      ].join('\n'))
      .replace('/* CATEGORY_ICONS */ {}', () => JSON.stringify(icons));
    this.registerMarkdownCodeBlockProcessor('expense-month', (_source, el, ctx) => {
      const month = reportPath.exec(ctx.sourcePath)?.[1];
      if (month) ctx.addChild(new MonthView(el, this.ledger, month));
    });
    this.registerMarkdownCodeBlockProcessor('expense-records', (_source, el, ctx) => {
      if (ctx.sourcePath === recordsPath) ctx.addChild(new RecordsView(el, this));
    });
    this.registerMarkdownCodeBlockProcessor('diary-expenses', (_source, el, ctx) => {
      if (!dayPath.test(ctx.sourcePath)) return;
      const file = this.app.vault.getAbstractFileByPath(ctx.sourcePath);
      if (file) ctx.addChild(new BookView(el, this, file, page));
    });
  }
};

class MonthView extends MarkdownRenderChild {
  constructor(el, ledger, month) {
    super(el);
    this.ledger = ledger;
    this.month = month;
    this.chart = 'bar';
    this.excludeHousing = false;
    this.version = 0;
    this.rows = [];
  }
  onload() {
    this.containerEl.addClass('expense-month');
    this.chartOutput = this.containerEl.createDiv();
    this.details = new ExpenseDetails(this.containerEl, this.month);
    watchDays(this, this.ledger.vault, this.month, () => this.refresh());
    this.refresh();
  }
  async refresh() {
    const version = ++this.version;
    try {
      const {rows} = await this.ledger.snapshot(this.month);
      if (version !== this.version) return;
      this.rows = rows;
      this.drawChart();
      this.details.update(rows);
    } catch (e) {
      if (version === this.version) {
        this.chartOutput.setText(e.message);
        this.details.update(null);
      }
    }
  }
  drawChart() {
    const root = this.chartOutput;
    root.empty();
    const totals = new Map(categories.map(name => [name,0]));
    for (const row of this.rows) totals.set(row.category, totals.get(row.category) + cashOutlay(row));
    const total = [...totals.values()].reduce((sum,n) => sum+n,0);
    const header = root.createDiv({cls:'expense-heading'});
    const lead = header.createDiv();
    lead.createEl('small',{text:'本月实际开支'});
    lead.createEl('strong',{text:money(total)});
    const used = this.rows.reduce((sum, row) => sum + storedUse(row), 0);
    lead.createEl('small',{text:'本月储值使用 ' + money(used)});
    const buttons = header.createDiv({cls:'expense-tabs',attr:{role:'group','aria-label':'图表类型'}});
    for (const [mode,label] of [['bar','柱状图'],['pie','圆饼图']]) {
      const button = buttons.createEl('button',{text:label,attr:{'aria-pressed':String(this.chart===mode)}});
      button.onclick = () => {this.chart=mode;this.drawChart();root.querySelector('[aria-pressed=true]')?.focus();};
    }
    const filter = root.createEl('label',{cls:'expense-filter'});
    const toggle = filter.createEl('input',{type:'checkbox'});
    toggle.checked=this.excludeHousing;
    filter.appendText(' 隐藏居住支出');
    toggle.onchange=()=>{this.excludeHousing=toggle.checked;this.drawChart();root.querySelector('input')?.focus();};
    const groups = [...totals].filter(([name,n])=>n>0 && !(this.excludeHousing && name==='居住')).sort((a,b)=>b[1]-a[1]);
    if (!groups.length) {root.createEl('p',{text:'图中暂无实际开支。'});return;}
    const visible = groups.reduce((sum,[,n])=>sum+n,0);
    if (this.excludeHousing) root.createEl('small',{text:'图中合计 '+money(visible)+'，占比按此金额计算。'});
    const plot = root.createDiv({cls:'expense-plot '+this.chart});
    const list = plot.createDiv({cls:'expense-legend'});
    const stops=[];
    let cumulative=0;
    for (const [name,n] of groups) {
      const color = name==='其他'?'var(--text-muted)': 'var(--color-'+palette[name]+')';
      const row=list.createDiv({cls:'expense-line'});
      row.style.setProperty('--ink',color);
      const label=row.createEl('button',{cls:'expense-category expense-category-button',
        attr:{type:'button','aria-label':'查看'+name+'明细'}});
      const glyph=getIcon(symbols[name]);
      if (glyph) label.appendChild(glyph);
      label.appendText(name);
      label.onclick = () => {
        this.details.category.value = name;
        this.details.render();
        this.details.category.focus();
      };
      row.createEl('b',{text:money(n)});
      const pct=n/visible*100;
      row.createEl('small',{text:pct<0.1?'<0.1%':Number(pct.toFixed(1))+'%'});
      if (this.chart==='bar') {
        const track=row.createDiv({cls:'expense-ruler'});
        track.createDiv().style.width=(100*n/groups[0][1])+'%';
      }
      const start=cumulative/visible*100;
      cumulative+=n;
      stops.push(color+' '+start+'% '+(cumulative/visible*100)+'%');
    }
    if (this.chart==='pie') {
      const ring=plot.createDiv({cls:'expense-ring',attr:{'aria-hidden':'true'}});
      ring.style.background=groups.length===1?stops[0].split(' ')[0]:'conic-gradient('+stops.join(',')+')';
      const center=ring.createDiv();
      center.createEl('small',{text:this.excludeHousing?'图中合计':'实际开支'});
      center.createEl('b',{text:money(visible)});
      plot.prepend(ring);
    }
  }
}

class RecordsView extends MarkdownRenderChild {
  constructor(el, plugin) {
    super(el);
    this.plugin = plugin;
    this.ledger = plugin.ledger;
    this.version = 0;
  }
  onload() {
    this.details = new ExpenseDetails(this.containerEl, undefined, entry => this.remove(entry));
    watchDays(this, this.ledger.vault, null, () => this.refresh());
    this.refresh();
  }
  async refresh() {
    const version = ++this.version;
    try {
      const days = await this.ledger.readDays();
      if (version !== this.version) return;
      const errors = days.filter(day => day.error);
      const warning = errors.length ? '有 '+errors.length+' 天的账目待核对，以下仅汇总已读取的记录。' : '';
      const balances = new Map();
      projectHistory(days, (row, amount) => balances.set(row, amount));
      this.details.update(days.slice().reverse().flatMap(day => day.rows), warning, balances);
    } catch (error) {
      if (version === this.version) this.details.update(null, error.message);
    }
  }
  async remove(entry) {
    try {
      if (await this.plugin.removeExpense(entry)) {
        await this.refresh();
        new Notice('已删除 · '+entry.item);
      }
    } catch (error) {
      new Notice(error.message);
      await this.refresh();
    }
  }
}

class ExpenseDetails {
  constructor(container, month, onDelete) {
    this.month = month;
    this.onDelete = onDelete;
    this.transactions = [];
    const section = container.createDiv({cls:'expense-details'});
    if (month) section.createEl('h3',{text:'逐笔明细'});
    const filters = section.createDiv({cls:'expense-detail-filters'});
    const makeLabel = text => filters.createEl('label',{text});
    this.keyword = makeLabel('搜索项目').createEl('input',{
      attr:{type:'search', placeholder:'输入项目关键词', maxlength:'80'}
    });
    this.category = makeLabel('分类').createEl('select');
    this.category.createEl('option',{text:'全部分类',attr:{value:''}});
    for (const name of categories) this.category.createEl('option',{text:name,attr:{value:name}});
    const dateAttrs = {type:'date'};
    if (month) {
      const [year, monthNumber] = month.split('-').map(Number);
      const lastDay = new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
      Object.assign(dateAttrs, {min:month+'-01',max:month+'-'+lastDay});
    }
    this.from = makeLabel('起始日期').createEl('input',{attr:dateAttrs});
    this.to = makeLabel('结束日期').createEl('input',{attr:dateAttrs});
    this.keyword.oninput = this.category.onchange = this.from.oninput = this.to.oninput = () => this.render();
    this.warning = section.createEl('p',{cls:'expense-detail-warning',attr:{role:'status'}});
    this.totals = section.createEl('p',{cls:'expense-detail-totals',attr:{'aria-live':'polite'}});
    this.totals.setText('正在读取账目…');
    this.detailOutput = section.createDiv({cls:'expense-detail-scroll'});
  }
  update(rows, warning = '', balances) {
    this.transactions = rows?.flatMap(source => paymentDetails(source).map(detail => ({
      ...detail, source, balance:balances?.get(source)
    }))) ?? null;
    this.warning.setText(warning);
    this.render();
  }
  render() {
    const root = this.detailOutput;
    root.empty();
    if (!this.transactions) {
      this.totals.setText('明细待核对');
      return;
    }
    const {value:keyword} = this.keyword;
    const {value:category} = this.category;
    const {value:from} = this.from;
    const {value:to} = this.to;
    if (from && to && from > to) {
      this.totals.setText('起始日期须早于或等于结束日期。');
      return;
    }
    const rows = this.transactions.filter(row =>
      (!category || row.category === category) && (!from || row.date >= from) && (!to || row.date <= to)
        && searchRank(row.item + (row.note ?? ''), keyword) >= 0);
    const cash = rows.reduce((sum,row) => sum+row.cash,0);
    const used = rows.reduce((sum,row) => sum+row.used,0);
    this.totals.setText('实际开支 '+money(cash)+' · 储值使用 '+money(used)+' · '+rows.length+' 笔');
    if (!rows.length) {
      root.createEl('p',{text:'当前筛选范围内没有明细。'});
      return;
    }
    const table = root.createEl('table',{cls:'expense-detail-table'});
    const heading = table.createEl('thead').createEl('tr');
    const columns = ['日期','项目','实际开支','储值使用'];
    if (this.onDelete) columns.push('核销后余额','操作');
    for (const label of columns) {
      heading.createEl('th',{text:label,attr:{scope:'col'}});
    }
    const body = table.createEl('tbody');
    const withAction = new Set();
    for (const row of rows) {
      const line = body.createEl('tr');
      line.createEl('td',{text:this.month ? row.date.slice(5) : row.date});
      const item = line.createEl('td',{text:row.item});
      item.createEl('small',{text:row.category+' · '+row.kind+(row.note ? ' · '+row.note : '')});
      line.createEl('td',{text:row.kind === '充值待核对' ? '待核对' : money(row.cash)});
      line.createEl('td',{text:money(row.used)});
      if (this.onDelete) {
        const balance = row.balance == null ? '待核对' : money(row.balance);
        line.createEl('td',{text:row.kind === '核销' ? balance : '—'});
        const actions = line.createEl('td');
        if (!withAction.has(row.source)) {
          withAction.add(row.source);
          const button = actions.createEl('button',{text:'删除',cls:'expense-delete',
            attr:{type:'button','aria-label':'删除 '+row.source.item+' 的整笔记录'}});
          button.onclick = async () => {
            button.disabled = true;
            try { await this.onDelete(row.source); }
            finally { button.disabled = false; }
          };
        }
      }
    }
  }
}
