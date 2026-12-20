export type LegalPageSlug = 'regulamin' | 'polityka-prywatnosci'

export interface LegalPageData {
  slug: LegalPageSlug
  title: string
  contentHtml: string
  updatedAt: string
}

export const LEGAL_PAGE_SLUGS: LegalPageSlug[] = ['regulamin', 'polityka-prywatnosci']

export const LEGAL_PAGE_META: Record<
  LegalPageSlug,
  {
    label: string
    publicPath: string
    description: string
  }
> = {
  regulamin: {
    label: 'Regulamin',
    publicPath: '/regulamin',
    description: 'Zasady rezerwacji, płatności oraz pobytu w Pensjonacie Jaśmin w Rowach.',
  },
  'polityka-prywatnosci': {
    label: 'Polityka prywatności',
    publicPath: '/polityka-prywatnosci',
    description: 'Informacje o przetwarzaniu danych osobowych (RODO) i plikach cookies w Pensjonacie Jaśmin w Rowach.',
  },
}

export const DEFAULT_LEGAL_PAGES: Record<LegalPageSlug, LegalPageData> = {
  regulamin: {
    slug: 'regulamin',
    title: 'Regulamin Pensjonatu Jaśmin Rowy',
    updatedAt: '2026-12-21T00:00:00.000Z',
    contentHtml: `<h2>1. Postanowienia ogólne</h2>
<p>Niniejszy regulamin określa zasady rezerwacji, płatności oraz pobytu w obiekcie <strong>Pensjonat Jaśmin</strong> w Rowach.</p>
<p>Dokonanie rezerwacji oznacza zapoznanie się z niniejszym regulaminem i akceptację jego postanowień.</p>

<h2>2. Rezerwacja i płatność</h2>
<ul>
  <li>Rezerwacji można dokonać bezpośrednio przez formularz na stronie internetowej lub kontaktując się z recepcją pod adresem <a href="mailto:rezerwacje@jasminrowy.pl">rezerwacje@jasminrowy.pl</a>.</li>
  <li>Warunkiem potwierdzenia rezerwacji jest dokonanie wpłaty pełnej kwoty pobytu lub zadatku w wysokości 30% wartości rezerwacji.</li>
  <li>Pozostałą kwotę (w przypadku wyboru zadatku) należy uregulować najpóźniej w dniu przyjazdu podczas zameldowania.</li>
</ul>

<h2>3. Doba hotelowa</h2>
<ul>
  <li>Doba hotelowa rozpoczyna się o godzinie <strong>15:00</strong> w dniu przyjazdu, a kończy o godzinie <strong>10:00</strong> w dniu wyjazdu.</li>
  <li>W miarę dostępności apartamentów istnieje możliwość wcześniejszego zameldowania lub późniejszego wymeldowania po uprzednim uzgodnieniu z gospodarzem.</li>
</ul>

<h2>4. Anulowanie i zmiana terminu rezerwacji</h2>
<ul>
  <li>Bezpłatne anulowanie lub zmiana terminu rezerwacji możliwe są najpóźniej na <strong>14 dni</strong> przed planowanym przyjazdem.</li>
  <li>W przypadku anulowania rezerwacji w terminie krótszym niż 14 dni przed przyjazdem wpłacony zadatek nie podlega zwrotowi.</li>
  <li>Niestawienie się gościa w obiekcie w dniu przyjazdu (brak kontaktu do godz. 20:00) traktowane jest jako rezygnacja z pobytu.</li>
</ul>

<h2>5. Zasady pobytu</h2>
<ul>
  <li>Cisza nocna obowiązuje w godzinach od <strong>22:00 do 6:00</strong>.</li>
  <li>W apartamentach obowiązuje całkowity zakaz palenia wyrobów tytoniowych i e-papierosów.</li>
  <li>Gość ponosi odpowiedzialność materialną za uszkodzenia wyposażenia powstałe z jego winy.</li>
  <li>Pobyt ze zwierzętami możliwy jest wyłącznie po wcześniejszym uzgodnieniu z obiektem.</li>
</ul>

<h2>6. Reklamacje i kontakt</h2>
<p>Wszelkie uwagi dotyczące pobytu prosimy zgłaszać niezwłocznie gospodarzowi na miejscu lub mailowo na adres <a href="mailto:rezerwacje@jasminrowy.pl">rezerwacje@jasminrowy.pl</a>. Reklamacje rozpatrywane są w terminie do 14 dni od daty ich otrzymania.</p>`,
  },
  'polityka-prywatnosci': {
    slug: 'polityka-prywatnosci',
    title: 'Polityka prywatności i ochrony danych osobowych',
    updatedAt: '2026-12-21T00:00:00.000Z',
    contentHtml: `<h2>1. Administrator danych osobowych</h2>
<p>Administratorem Twoich danych osobowych jest <strong>Pensjonat Jaśmin Rowy</strong>. W sprawach związanych z ochroną danych osobowych możesz skontaktować się z nami pod adresem e-mail: <a href="mailto:rezerwacje@jasminrowy.pl">rezerwacje@jasminrowy.pl</a>.</p>

<h2>2. Zakres i cel przetwarzania danych</h2>
<p>Przetwarzamy dane osobowe podane w formularzu rezerwacyjnym (imię, nazwisko, adres e-mail, numer telefonu, termin pobytu oraz uwagi do rezerwacji) w następujących celach:</p>
<ul>
  <li>zawarcie i realizacja umowy o świadczenie usług noclegowych (art. 6 ust. 1 lit. b RODO),</li>
  <li>wypełnienie obowiązków prawnych ciążących na administratorze, w szczególności podatkowych i rachunkowych (art. 6 ust. 1 lit. c RODO),</li>
  <li>dochodzenie lub obrona przed ewentualnymi roszczeniami (art. 6 ust. 1 lit. f RODO).</li>
</ul>

<h2>3. Okres przechowywania danych</h2>
<p>Dane przetwarzane w celu realizacji rezerwacji przechowujemy przez okres trwania pobytu, a po jego zakończeniu przez czas wymagany przepisami prawa podatkowego i rachunkowego oraz do upływu terminu przedawnienia ewentualnych roszczeń.</p>

<h2>4. Odbiorcy danych</h2>
<p>Twoje dane mogą być przekazywane wyłącznie zaufanym podmiotom wspierającym realizację rezerwacji i płatności (m.in. operatorowi płatności Autopay, dostawcy hostingu i bazy danych oraz biuru rachunkowemu) na podstawie stosownych umów powierzenia przetwarzania danych.</p>

<h2>5. Twoje prawa</h2>
<p>Przysługuje Ci prawo do:</p>
<ul>
  <li>dostępu do treści swoich danych oraz otrzymania ich kopii,</li>
  <li>sprostowania (poprawienia) nieprawidłowych lub niekompletnych danych,</li>
  <li>usunięcia danych lub ograniczenia ich przetwarzania w przypadkach przewidzianych przez RODO,</li>
  <li>wniesienia sprzeciwu wobec przetwarzania danych oraz przenoszenia danych,</li>
  <li>wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (UODO).</li>
</ul>

<h2>6. Pliki cookies</h2>
<p>Strona wykorzystuje wyłącznie niezbędne pliki cookies zapewniające prawidłowe działanie serwisu, obsługę sesji oraz proces rezerwacji online.</p>`,
  },
}

/**
 * Usuwa potencjalnie niebezpieczne znaczniki i atrybuty ze HTML zapisanego przez WYSIWYG.
 */
export function sanitizeLegalHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, 'href="#"')
}
