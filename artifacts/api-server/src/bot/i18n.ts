export type Lang = "ru" | "en";

export const e = {
  gift:  `<tg-emoji emoji-id="5203996991054432397">🎁</tg-emoji>`,
  bolt:  `<tg-emoji emoji-id="5258203794772085854">⚡️</tg-emoji>`,
  n4:    `<tg-emoji emoji-id="5794241397217304511">4️⃣</tg-emoji>`,
  n3:    `<tg-emoji emoji-id="5794280000383358988">3️⃣</tg-emoji>`,
  n2:    `<tg-emoji emoji-id="5794085322400733645">2️⃣</tg-emoji>`,
  n1:    `<tg-emoji emoji-id="5794164805065514131">1️⃣</tg-emoji>`,
  coin:  `<tg-emoji emoji-id="6039802097916974085">🪙</tg-emoji>`,
  box:   `<tg-emoji emoji-id="5884479287171485878">📦</tg-emoji>`,
  bulb:  `<tg-emoji emoji-id="5893290369629556374">💡</tg-emoji>`,
  arrow: `<tg-emoji emoji-id="5443127283898405358">⬇️</tg-emoji>`,
  warn:  `<tg-emoji emoji-id="5440660757194744323">‼️</tg-emoji>`,
  usd:   `<tg-emoji emoji-id="5409048419211682843">💵</tg-emoji>`,
  bag:   `<tg-emoji emoji-id="5224257782013769471">💰</tg-emoji>`,
  card:  `<tg-emoji emoji-id="5445353829304387411">💳</tg-emoji>`,
  star:  `<tg-emoji emoji-id="5463289097336405244">⭐️</tg-emoji>`,
};

const SUPPORT = "@BenzGifts_Support";

function fmtLink(s: string): string {
  return s.startsWith("http") ? `<a href="${s}">${s}</a>` : s;
}

const ru = {
  welcome: (name: string) =>
    `${e.gift} <b>Добро пожаловать в BenzGifts</b>, ${name}!\n\n` +
    `<blockquote>${e.bolt} Ваш надёжный P2P-гарант:\n` +
    `${e.n1} Автоматические сделки с NFT и подарками\n` +
    `${e.n2} 🛡 Полная защита обеих сторон\n` +
    `${e.n3} ${e.coin} Реферальная программа — 50% от комиссии\n` +
    `${e.n4} ${e.box} Передача товаров через менеджера: ${SUPPORT}</blockquote>\n\n` +
    `${e.bulb} <b>Выберите действие ниже</b>`,

  btnRequisites: `📦 Реквизиты`,
  btnBalance:    `💰 Баланс`,
  btnReferrals:  `🔗 Рефералы`,
  btnNewDeal:    `🤝 Создать сделку`,
  btnMyDeals:    `🏁 Мои сделки`,
  btnJoinDeal:   `🔗 Войти в сделку`,
  btnLang:       `🌐 Язык / Lang`,
  btnSupport:    `🛠️ Поддержка`,
  btnBackMenu:   `⬇️ Назад в меню`,
  btnBack:       `↩️ Назад`,
  btnWithdraw:   `💵 Вывести`,

  requisitesTitle: (ton?: string|null, card?: string|null, tg?: string|null, usdt?: string|null) =>
    `${e.box} <b>Мои реквизиты</b>\n\n` +
    `${e.coin} TON (Tonkeeper): ${ton  ? `<code>${ton}</code>`  : `<i>не привязан</i>`}\n` +
    `${e.card} Карта:           ${card ? `<code>${card}</code>` : `<i>не привязана</i>`}\n` +
    `${e.star} Username (Stars): ${tg  ? `<code>${tg}</code>`   : `<i>не привязан</i>`}\n` +
    `${e.bag} USDT-кошелёк:    ${usdt ? `<code>${usdt}</code>` : `<i>не привязан</i>`}`,
  btnBindTon:   `🪙 Привязать TON`,
  btnBindCard:  `💳 Привязать карту`,
  btnBindTg:    `⭐️ Привязать Username`,
  btnBindUsdt:  `💰 Привязать USDT`,
  reqAskTon:    `${e.coin} Отправьте адрес вашего <b>TON-кошелька</b> (Tonkeeper):`,
  reqAskCard:   `${e.card} Отправьте <b>номер карты</b>:`,
  reqAskTg:     `${e.star} Отправьте <b>@username</b> для приёма Stars:`,
  reqAskUsdt:   `${e.bag} Отправьте адрес вашего <b>USDT-кошелька</b>:`,
  reqSaved:     `✅ Реквизиты сохранены!`,

  balanceTitle: (ton: string, usdt: string, rub: string, uah: string, byn: string, stars: string, deals: number) =>
    `${e.bag} <b>Ваш баланс</b>\n\n` +
    `${e.coin} TON: <b>${ton}</b>\n` +
    `${e.usd} USDT: <b>${usdt}</b>\n` +
    `🇷🇺 RUB: <b>${rub}</b>\n` +
    `🇺🇦 UAH: <b>${uah}</b>\n` +
    `🇧🇾 BYN: <b>${byn}</b>\n` +
    `${e.star} STARS: <b>${stars}</b>\n\n` +
    `🤝 Завершённых сделок: <b>${deals}</b>`,
  withdrawMinDeals:       `<blockquote>${e.warn} Для вывода средств нужно минимум 2 сделки ${e.warn}</blockquote>`,
  withdrawSelectCurrency: `${e.bag} <b>Выберите валюту для вывода:</b>`,
  withdrawEnterAmount:    (cur: string) => `${e.usd} Введите сумму для вывода в <b>${cur}</b>:`,
  withdrawInsufficient:   `${e.warn} Недостаточно средств на балансе.`,
  withdrawSuccess:        (amount: string, cur: string) =>
    `✅ <b>${amount} ${cur}</b> успешно переведены на ваш аккаунт Telegram.`,

  referralsTitle: (code: string, link: string, count: number, earned: string) =>
    `🔗 <b>Реферальная программа</b>\n\n` +
    `${e.bag} Вы получаете <b>50%</b> от комиссии за каждого приглашённого.\n\n` +
    `🔑 Ваш код: <code>${code}</code>\n` +
    `🌐 Ваша ссылка:\n<code>${link}</code>\n\n` +
    `👥 Приглашено: <b>${count}</b>\n` +
    `${e.usd} Заработано: <b>${earned} USDT</b>`,

  myDealsEmpty: `🏁 У вас пока нет сделок.`,

  dealRoleTitle:     `<blockquote>💭 Кем вы выступаете в этой сделке?</blockquote>`,
  btnBuyer:          `Я покупатель 💸`,
  btnSeller:         `Я продавец 🎁`,
  dealPayTitle:       `<blockquote>💭 Каким способом хотите оплатить?</blockquote>`,
  dealPayTitleSeller: `<blockquote>💭 В какой валюте хотите получить оплату?</blockquote>`,
  btnPayCard:        `💳 Карта (RUB)`,
  btnPayStars:       `⭐️ Stars`,
  btnPayCrypto:      `💲 Крипта (USDT)`,
  dealAmountStars:   `${e.star} Укажите количество Stars:`,
  dealAmountCard:    `${e.card} Укажите сумму (в рублях):`,
  dealAmountCrypto:  `${e.bag} Укажите сумму в USDT:`,
  dealInvalidAmount: `❌ Введите корректное число (например: <code>500</code>)`,
  dealDescTitle:     `<blockquote>✍️ Опишите предмет сделки:\n\nНапример: https://t.me/nft/PlushPepe-111\nили текстовое описание товара</blockquote>`,

  dealCreated: (code: string, role: string, currency: string, amount: string, desc: string, link: string) =>
    `✅ Сделка <b>${code}</b> создана!\n\n` +
    `🛒 Роль: <b>${role}</b>\n` +
    `${currency === "STARS" ? e.star : currency === "USDT" ? e.bag : e.card} Валюта: <b>${currency}</b>\n` +
    `${e.usd} Сумма: <b>${amount}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `📨 <b>Ссылка для партнёра:</b>\n<code>${link}</code>`,

  btnCancelDeal: `❌ Отменить сделку`,

  partnerJoined: (username: string, code: string, role: string, amount: string, currency: string, desc: string) =>
    `${e.bolt} <b>${username}</b> (${role}) подключился к сделке <b>${code}</b>\n\n` +
    `💰 Сумма: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `<blockquote>💌 Вся оплата ТОЛЬКО через ${SUPPORT}\nНе переводите средства напрямую!\n${e.warn} Проверьте реквизиты перед оплатой ${e.warn}</blockquote>`,

  partnerJoinedSeller: (username: string, code: string, amount: string, currency: string, desc: string) =>
    `${e.bolt} Покупатель <b>${username}</b> подключился к сделке <b>${code}</b>\n\n` +
    `💰 Сумма к получению: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `⏳ Ожидайте — покупатель производит оплату через ${SUPPORT}`,

  youJoinedAsBuyer: (code: string, amount: string, currency: string, desc: string) =>
    `✅ Вы присоединились к сделке <b>${code}</b> как <b>Покупатель</b>\n\n` +
    `💰 Сумма: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `<blockquote>💌 Вся оплата ТОЛЬКО через ${SUPPORT}\nНе переводите средства напрямую!\n${e.warn} Проверьте реквизиты перед оплатой ${e.warn}</blockquote>`,

  youJoinedAsSeller: (code: string, amount: string, currency: string, desc: string) =>
    `✅ Вы присоединились к сделке <b>${code}</b> как <b>Продавец</b>\n\n` +
    `💰 Сумма к получению: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `⏳ Ожидайте — покупатель производит оплату через ${SUPPORT}`,

  btnPay: (amount: string, currency: string) => `💵 Оплатить: ${amount} ${currency}`,

  payConfirmTitle: (amount: string, currency: string, desc: string) =>
    `💳 <b>Подтверждение оплаты</b>\n\n` +
    `💰 Сумма: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `<blockquote>⚠️ Убедитесь, что реквизиты верны.\nВся оплата только через @BenzGifts_Support</blockquote>`,
  btnConfirmPay: `✅ Подтвердить оплату`,
  btnCancelPay:  `❌ Отмена`,

  paymentAlert: `✅ Оплата подтверждена!`,
  paymentDone: (code: string, sellerUsername: string, amount: string, currency: string, desc: string) =>
    `✅ Оплата по сделке <b>${code}</b> принята!\n\n` +
    `👤 Продавец: <b>${sellerUsername}</b>\n` +
    `${e.usd} Сумма: <b>${amount} ${currency}</b>\n` +
    `🔗 NFT/Товар: ${fmtLink(desc)}\n\n` +
    `💤 Ожидайте — продавец передаёт товар менеджеру ${SUPPORT}`,

  btnSellerTransfer:         `✅ Я передал товар менеджеру`,
  sellerTransferNotifyBuyer: (code: string) =>
    `${e.box} Продавец передал товар менеджеру по сделке <b>${code}</b>.\nПодтвердите получение:`,
  btnConfirmReceipt: `✅ Подтвердить получение`,

  dealCompleted: (code: string) =>
    `🎉 Сделка <b>${code}</b> успешно завершена!\nСпасибо за доверие ♥️\n\n` +
    `<blockquote>✍️ Напишите отзыв — он будет отправлен вашему партнёру:</blockquote>`,
  reviewSent: (text: string) => `💬 Вы получили отзыв:\n\n<i>${text}</i>`,
  reviewDone: `✅ Отзыв отправлен! Сделка закрыта.`,

  disputeStep:   (code: string) => `${e.warn} Опишите причину спора по сделке <b>${code}</b>:`,
  disputeOpened: (code: string) => `${e.warn} <b>Спор по сделке ${code} открыт.</b>\n\nАдминистратор ${SUPPORT} рассмотрит ситуацию.`,
  disputeNotify: (code: string, reason: string) => `${e.warn} По сделке <b>${code}</b> открыт спор.\n\nПричина: ${reason}`,

  cancelDone: (code: string) => `❌ Сделка <b>${code}</b> отменена.`,

  joinStep:        `🔑 Введите <b>код сделки</b> (например: <code>#BNZA4K2MR</code>):`,
  joinNotFound:    `❌ Сделка с таким кодом не найдена.`,
  joinOwnDeal:     `❌ Вы не можете присоединиться к своей сделке.`,
  joinUnavailable: `❌ Эта сделка уже недоступна.`,

  langTitle: `🌐 <b>Выберите язык / Choose language:</b>`,
  langSet:   `✅ Язык изменён на Русский`,

  statusPending:     "⏳ Ожидает партнёра",
  statusPaid:        `${e.usd} Оплата получена`,
  statusTransferred: `${e.box} Товар у менеджера`,
  statusCompleted:   "✅ Завершена",
  statusDisputed:    `${e.warn} Спор`,
  statusCancelled:   "❌ Отменена",

  roleBuyer:  "Покупатель",
  roleSeller: "Продавец",

  dealDisputeBtn: `⚠️ Открыть спор`,
  dealJoinBtn:    `🔗 Присоединиться по коду`,

  goyTitle:       `${e.card} <b>Пополнение баланса</b>\n\nВыберите валюту:`,
  goyEnterAmount: (cur: string) => `${e.bag} Введите сумму пополнения в <b>${cur}</b>:`,
  goyAdded:       (amount: number, cur: string) => `✅ Баланс пополнен на <b>${amount} ${cur}</b>`,
  goyNoUser:      `❌ Пользователь не найден.`,
  goyUsage:       `❌ Использование: <code>/goy @username СУММА ВАЛЮТА</code>\nПример: <code>/goy @user123 500 RUB</code>`,
  setDealsUsage:  `❌ Использование: <code>/setdeals @username ЧИСЛО</code>`,
  setDealsNoUser: `❌ Пользователь не найден.`,
  setDealsDone:   (u: string, n: number) => `✅ Сделок для <b>@${u}</b>: <b>${n}</b>`,
};

export type Translations = typeof ru;

export const t: Record<"ru" | "en", Translations> = {
  ru,
  en: {
    ...ru,
    welcome: (name: string) =>
      `${e.gift} <b>Welcome to BenzGifts</b>, ${name}!\n\n` +
      `<blockquote>${e.bolt} Your reliable P2P guarantor:\n` +
      `${e.n1} Automated NFT & gift deals\n` +
      `${e.n2} 🛡 Full protection for both sides\n` +
      `${e.n3} ${e.coin} Referral program — 50% commission\n` +
      `${e.n4} ${e.box} Item transfer via manager: ${SUPPORT}</blockquote>\n\n` +
      `${e.bulb} <b>Choose an action below</b>`,
    btnRequisites:  `📦 Requisites`,
    btnBalance:     `💰 Balance`,
    btnReferrals:   `🔗 Referrals`,
    btnNewDeal:     `🤝 Create deal`,
    btnMyDeals:     `🏁 My deals`,
    btnJoinDeal:    `🔗 Join deal`,
    btnSupport:     `🛠️ Support`,
    langSet: `✅ Language set to English`,
    requisitesTitle: (ton, card, tg, usdt) =>
      `${e.box} <b>My Requisites</b>\n\n` +
      `${e.coin} TON (Tonkeeper): ${ton  ? `<code>${ton}</code>`  : `<i>not linked</i>`}\n` +
      `${e.card} Card:            ${card ? `<code>${card}</code>` : `<i>not linked</i>`}\n` +
      `${e.star} Username (Stars): ${tg  ? `<code>${tg}</code>`   : `<i>not linked</i>`}\n` +
      `${e.bag} USDT wallet:     ${usdt ? `<code>${usdt}</code>` : `<i>not linked</i>`}`,
    btnBindTon:  `🪙 Link TON`,
    btnBindCard: `💳 Link Card`,
    btnBindTg:   `⭐️ Link Username`,
    btnBindUsdt: `💰 Link USDT`,
    reqAskTon:  `${e.coin} Send your <b>TON wallet address</b> (Tonkeeper):`,
    reqAskCard: `${e.card} Send your <b>card number</b>:`,
    reqAskTg:   `${e.star} Send your <b>Telegram @username</b> for Stars:`,
    reqAskUsdt: `${e.bag} Send your <b>USDT wallet address</b>:`,
    reqSaved:   `✅ Requisites saved!`,
    balanceTitle: (ton, usdt, rub, uah, byn, stars, deals) =>
      `${e.bag} <b>Your Balance</b>\n\n` +
      `${e.coin} TON: <b>${ton}</b>\n` +
      `${e.usd} USDT: <b>${usdt}</b>\n` +
      `🇷🇺 RUB: <b>${rub}</b>\n` +
      `🇺🇦 UAH: <b>${uah}</b>\n` +
      `🇧🇾 BYN: <b>${byn}</b>\n` +
      `${e.star} STARS: <b>${stars}</b>\n\n` +
      `🤝 Completed deals: <b>${deals}</b>`,
    withdrawMinDeals:       `<blockquote>${e.warn} You need at least 2 completed deals to withdraw ${e.warn}</blockquote>`,
    withdrawSelectCurrency: `${e.bag} <b>Select withdrawal currency:</b>`,
    withdrawEnterAmount:    (cur) => `${e.usd} Enter amount to withdraw in <b>${cur}</b>:`,
    withdrawInsufficient:   `${e.warn} Insufficient balance.`,
    withdrawSuccess:        (amount, cur) => `✅ <b>${amount} ${cur}</b> sent to your Telegram account.`,
    referralsTitle: (code, link, count, earned) =>
      `🔗 <b>Referral Program</b>\n\n` +
      `${e.bag} Earn <b>50%</b> commission per referred user.\n\n` +
      `🔑 Code: <code>${code}</code>\n` +
      `🌐 Link:\n<code>${link}</code>\n\n` +
      `👥 Invited: <b>${count}</b>\n` +
      `${e.usd} Earned: <b>${earned} USDT</b>`,
    dealAmountStars:  `${e.star} Enter number of Stars:`,
    dealAmountCard:   `${e.card} Enter amount (RUB):`,
    dealAmountCrypto: `${e.bag} Enter amount in USDT:`,
    dealCreated: (code, role, currency, amount, desc, link) =>
      `✅ Deal <b>${code}</b> created!\n\n` +
      `🛒 Role: <b>${role}</b>\n` +
      `${currency === "STARS" ? e.star : currency === "USDT" ? e.bag : e.card} Currency: <b>${currency}</b>\n` +
      `${e.usd} Amount: <b>${amount}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `📨 <b>Partner link:</b>\n<code>${link}</code>`,
    dealPayTitleSeller: `<blockquote>💭 In what currency do you want to receive payment?</blockquote>`,
    btnPayCard:  `💳 Card (RUB)`,
    btnPayCrypto: `💲 Crypto (USDT)`,
    partnerJoined: (username: string, code: string, role: string, amount: string, currency: string, desc: string) =>
      `${e.bolt} <b>${username}</b> (${role}) joined deal <b>${code}</b>\n\n` +
      `💰 Amount: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `<blockquote>💌 All payments ONLY through ${SUPPORT}\nDo not transfer funds directly!\n${e.warn} Check details before paying ${e.warn}</blockquote>`,
    partnerJoinedSeller: (username: string, code: string, amount: string, currency: string, desc: string) =>
      `${e.bolt} Buyer <b>${username}</b> joined deal <b>${code}</b>\n\n` +
      `💰 Amount to receive: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `⏳ Waiting — buyer is making payment through ${SUPPORT}`,
    youJoinedAsBuyer: (code: string, amount: string, currency: string, desc: string) =>
      `✅ You joined deal <b>${code}</b> as <b>Buyer</b>\n\n` +
      `💰 Amount: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `<blockquote>💌 All payments ONLY through ${SUPPORT}\nDo not transfer funds directly!\n${e.warn} Check details before paying ${e.warn}</blockquote>`,
    youJoinedAsSeller: (code: string, amount: string, currency: string, desc: string) =>
      `✅ You joined deal <b>${code}</b> as <b>Seller</b>\n\n` +
      `💰 Amount to receive: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `⏳ Waiting — buyer is making payment through ${SUPPORT}`,
    btnPay: (amount, currency) => `💵 Pay: ${amount} ${currency}`,
    payConfirmTitle: (amount: string, currency: string, desc: string) =>
      `💳 <b>Payment Confirmation</b>\n\n` +
      `💰 Amount: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `<blockquote>⚠️ Make sure the details are correct.\nAll payments only through @BenzGifts_Support</blockquote>`,
    btnConfirmPay: `✅ Confirm payment`,
    btnCancelPay:  `❌ Cancel`,
    paymentDone: (code, sellerUsername, amount, currency, desc) =>
      `✅ Payment for deal <b>${code}</b> accepted!\n\n` +
      `👤 Seller: <b>${sellerUsername}</b>\n` +
      `${e.usd} Amount: <b>${amount} ${currency}</b>\n` +
      `🔗 NFT/Item: ${fmtLink(desc)}\n\n` +
      `💤 Waiting — seller transfers item to manager ${SUPPORT}`,
    sellerTransferNotifyBuyer: (code) =>
      `${e.box} Seller transferred item to manager for deal <b>${code}</b>.\nConfirm receipt:`,
    dealCompleted: (code) =>
      `🎉 Deal <b>${code}</b> completed!\nThank you for your trust ♥️\n\n` +
      `<blockquote>✍️ Leave a review — it will be sent to your partner:</blockquote>`,
    disputeStep:   (code) => `${e.warn} Describe the dispute reason for deal <b>${code}</b>:`,
    disputeOpened: (code) => `${e.warn} <b>Dispute for deal ${code} opened.</b>\n\nAdmin ${SUPPORT} will review.`,
    disputeNotify: (code, reason) => `${e.warn} Dispute on deal <b>${code}</b>.\n\nReason: ${reason}`,
    statusPaid:        `${e.usd} Payment received`,
    statusTransferred: `${e.box} Item with manager`,
    statusDisputed:    `${e.warn} Dispute`,
    joinStep:        `🔑 Enter <b>deal code</b> (e.g. <code>#BNZA4K2MR</code>):`,
    joinNotFound:    `❌ Deal not found.`,
    joinOwnDeal:     `❌ You cannot join your own deal.`,
    joinUnavailable: `❌ Deal is no longer available.`,
    goyTitle:       `${e.card} <b>Balance Top-up</b>\n\nSelect currency:`,
    goyEnterAmount: (cur) => `${e.bag} Enter amount in <b>${cur}</b>:`,
    goyAdded:       (amount, cur) => `✅ Balance credited: <b>${amount} ${cur}</b>`,
  },
};

export function tr(lang: string | null | undefined): Translations {
  return lang === "en" ? t.en : t.ru;
}
