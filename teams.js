/*
 * FC Pitch Night — built-in team database
 * 125 clubs and national teams across the Premier League, La Liga, Serie A,
 * Bundesliga, Ligue 1, Rest of World and international football.
 *
 * Every team carries authentic kit colours plus a pattern recipe. The app uses
 * these to draw a crisp inline SVG shield. `logoUrl` is an optional live crest
 * image; if it cannot load (offline, blocked network, 404) the SVG shield is
 * already underneath and the failed image is removed automatically.
 *
 * The compact rows keep the dataset easy to scan:
 * [id, name, league, country, stars, primaryColor, secondaryColor, pattern, initials, crest]
 * Club crests live on ESPN's public CDN. National-team rows use a `c:` prefix.
 */
const CLUB_CREST_BASE = 'https://a.espncdn.com/i/teamlogos/soccer/500/';
const NATION_CREST_BASE = 'https://a.espncdn.com/i/teamlogos/countries/500/';

const TEAM_ROWS = [
  /* ───────────────────────── Premier League (20) ───────────────────────── */
  ['arsenal', 'Arsenal', 'Premier League', 'England', 4.5, '#E20520', '#FFFFFF', 'solid', 'ARS', '359'],
  ['aston-villa', 'Aston Villa', 'Premier League', 'England', 4.0, '#670E36', '#95BFE5', 'halves', 'AVL', '362'],
  ['bournemouth', 'AFC Bournemouth', 'Premier League', 'England', 3.5, '#DA291C', '#111111', 'stripes', 'BOU', '349'],
  ['brentford', 'Brentford', 'Premier League', 'England', 3.5, '#E30613', '#FFFFFF', 'stripes', 'BRE', '337'],
  ['brighton', 'Brighton', 'Premier League', 'England', 4.0, '#0057B8', '#FFFFFF', 'stripes', 'BHA', '331'],
  ['chelsea', 'Chelsea', 'Premier League', 'England', 4.5, '#034694', '#FFFFFF', 'solid', 'CHE', '363'],
  ['crystal-palace', 'Crystal Palace', 'Premier League', 'England', 4.0, '#1B458F', '#C4122E', 'stripes', 'CRY', '384'],
  ['everton', 'Everton', 'Premier League', 'England', 3.5, '#003399', '#FFFFFF', 'solid', 'EVE', '368'],
  ['fulham', 'Fulham', 'Premier League', 'England', 3.5, '#FFFFFF', '#000000', 'solid', 'FUL', '370'],
  ['leeds-united', 'Leeds United', 'Premier League', 'England', 3.5, '#FFFFFF', '#1D428A', 'sash', 'LEE', '357'],
  ['leicester-city', 'Leicester City', 'Premier League', 'England', 4.0, '#003090', '#FDBE11', 'solid', 'LEI', '375'],
  ['liverpool', 'Liverpool', 'Premier League', 'England', 5.0, '#C8102E', '#00B2A9', 'solid', 'LIV', '364'],
  ['manchester-city', 'Manchester City', 'Premier League', 'England', 5.0, '#6CABDD', '#FFFFFF', 'solid', 'MCI', '382'],
  ['manchester-united', 'Manchester United', 'Premier League', 'England', 4.5, '#DA291C', '#FBE122', 'solid', 'MUN', '360'],
  ['newcastle-united', 'Newcastle United', 'Premier League', 'England', 4.0, '#241F20', '#FFFFFF', 'stripes', 'NEW', '361'],
  ['nottingham-forest', 'Nottingham Forest', 'Premier League', 'England', 4.0, '#DD0000', '#FFFFFF', 'solid', 'NFO', '393'],
  ['sunderland', 'Sunderland', 'Premier League', 'England', 3.5, '#EB172B', '#FFFFFF', 'stripes', 'SUN', '366'],
  ['tottenham', 'Tottenham Hotspur', 'Premier League', 'England', 4.0, '#FFFFFF', '#132257', 'solid', 'TOT', '367'],
  ['west-ham', 'West Ham United', 'Premier League', 'England', 4.0, '#7A263A', '#1BB1E7', 'halves', 'WHU', '371'],
  ['wolves', 'Wolverhampton', 'Premier League', 'England', 4.0, '#FDB913', '#231F20', 'solid', 'WOL', '380'],

  /* ─────────────────────────── La Liga (16) ────────────────────────────── */
  ['athletic-club', 'Athletic Club', 'La Liga', 'Spain', 4.0, '#EE2523', '#FFFFFF', 'stripes', 'ATH', '93'],
  ['atletico-madrid', 'Atlético Madrid', 'La Liga', 'Spain', 4.5, '#CB3524', '#FFFFFF', 'stripes', 'ATM', '1068'],
  ['barcelona', 'Barcelona', 'La Liga', 'Spain', 5.0, '#A50044', '#004D98', 'stripes', 'BAR', '83'],
  ['celta-vigo', 'Celta Vigo', 'La Liga', 'Spain', 3.5, '#8AC3EE', '#FFFFFF', 'solid', 'CEL', '85'],
  ['deportivo', 'Deportivo La Coruña', 'La Liga', 'Spain', 3.5, '#0067B1', '#FFFFFF', 'stripes', 'DEP', '90'],
  ['elche', 'Elche', 'La Liga', 'Spain', 3.5, '#FFFFFF', '#05642C', 'stripes', 'ELC', '3751'],
  ['espanyol', 'Espanyol', 'La Liga', 'Spain', 3.5, '#007FC8', '#FFFFFF', 'stripes', 'ESP', '88'],
  ['getafe', 'Getafe', 'La Liga', 'Spain', 3.5, '#005999', '#FFFFFF', 'solid', 'GET', '2922'],
  ['osasuna', 'Osasuna', 'La Liga', 'Spain', 3.5, '#D91A21', '#0A346F', 'solid', 'OSA', '97'],
  ['rayo-vallecano', 'Rayo Vallecano', 'La Liga', 'Spain', 3.5, '#FFFFFF', '#E53027', 'sash', 'RAY', '101'],
  ['real-betis', 'Real Betis', 'La Liga', 'Spain', 4.0, '#00954C', '#FFFFFF', 'stripes', 'BET', '244'],
  ['real-madrid', 'Real Madrid', 'La Liga', 'Spain', 5.0, '#FFFFFF', '#FEBE10', 'solid', 'RMA', '86'],
  ['real-sociedad', 'Real Sociedad', 'La Liga', 'Spain', 4.0, '#0067B1', '#FFFFFF', 'stripes', 'RSO', '89'],
  ['sevilla', 'Sevilla', 'La Liga', 'Spain', 4.0, '#FFFFFF', '#D71920', 'solid', 'SEV', '243'],
  ['valencia', 'Valencia', 'La Liga', 'Spain', 4.0, '#FFFFFF', '#F18E00', 'solid', 'VAL', '94'],
  ['villarreal', 'Villarreal', 'La Liga', 'Spain', 4.0, '#FFE667', '#005187', 'solid', 'VIL', '102'],

  /* ─────────────────────────── Serie A (16) ────────────────────────────── */
  ['ac-milan', 'AC Milan', 'Serie A', 'Italy', 4.5, '#FB090B', '#000000', 'stripes', 'MIL', '103'],
  ['atalanta', 'Atalanta', 'Serie A', 'Italy', 4.0, '#1E71B8', '#000000', 'stripes', 'ATA', '105'],
  ['bologna', 'Bologna', 'Serie A', 'Italy', 3.5, '#1A2F48', '#A51C30', 'stripes', 'BOL', '107'],
  ['cagliari', 'Cagliari', 'Serie A', 'Italy', 3.5, '#B5102C', '#0B2B5B', 'halves', 'CAG', '2925'],
  ['como', 'Como', 'Serie A', 'Italy', 3.5, '#0057A8', '#FFFFFF', 'solid', 'COM', '2572'],
  ['fiorentina', 'Fiorentina', 'Serie A', 'Italy', 4.0, '#4B1E7A', '#FFFFFF', 'solid', 'FIO', '109'],
  ['genoa', 'Genoa', 'Serie A', 'Italy', 3.5, '#B5121B', '#0B2B5B', 'halves', 'GEN', '3263'],
  ['inter', 'Inter Milan', 'Serie A', 'Italy', 5.0, '#0055A4', '#000000', 'stripes', 'INT', '110'],
  ['juventus', 'Juventus', 'Serie A', 'Italy', 4.5, '#000000', '#FFFFFF', 'stripes', 'JUV', '111'],
  ['lazio', 'Lazio', 'Serie A', 'Italy', 4.0, '#8ECBEF', '#FFFFFF', 'solid', 'LAZ', '112'],
  ['napoli', 'Napoli', 'Serie A', 'Italy', 4.5, '#12A0D7', '#FFFFFF', 'solid', 'NAP', '114'],
  ['parma', 'Parma', 'Serie A', 'Italy', 3.5, '#FFD200', '#0A1E5C', 'hoops', 'PAR', '115'],
  ['roma', 'AS Roma', 'Serie A', 'Italy', 4.5, '#8E1F2F', '#F0BC42', 'solid', 'ROM', '104'],
  ['sassuolo', 'Sassuolo', 'Serie A', 'Italy', 3.5, '#00A752', '#000000', 'stripes', 'SAS', '3997'],
  ['torino', 'Torino', 'Serie A', 'Italy', 3.5, '#8A1A22', '#FFFFFF', 'solid', 'TOR', '239'],
  ['udinese', 'Udinese', 'Serie A', 'Italy', 3.5, '#000000', '#FFFFFF', 'stripes', 'UDI', '118'],

  /* ────────────────────────── Bundesliga (16) ──────────────────────────── */
  ['augsburg', 'FC Augsburg', 'Bundesliga', 'Germany', 3.5, '#BA3733', '#FFFFFF', 'stripes', 'FCA', '3841'],
  ['bayern-munich', 'Bayern Munich', 'Bundesliga', 'Germany', 5.0, '#DC052D', '#0066B2', 'solid', 'FCB', '132'],
  ['borussia-dortmund', 'Borussia Dortmund', 'Bundesliga', 'Germany', 4.5, '#FDE100', '#000000', 'solid', 'BVB', '124'],
  ['eintracht-frankfurt', 'Eintracht Frankfurt', 'Bundesliga', 'Germany', 4.0, '#E1000F', '#000000', 'solid', 'SGE', '125'],
  ['freiburg', 'SC Freiburg', 'Bundesliga', 'Germany', 3.5, '#E2001A', '#FFFFFF', 'solid', 'SCF', '126'],
  ['hamburg', 'Hamburg SV', 'Bundesliga', 'Germany', 3.5, '#0A3A82', '#FFFFFF', 'solid', 'HSV', '127'],
  ['hoffenheim', 'TSG Hoffenheim', 'Bundesliga', 'Germany', 3.5, '#1C63B7', '#FFFFFF', 'solid', 'TSG', '7911'],
  ['koln', 'FC Cologne', 'Bundesliga', 'Germany', 3.5, '#ED1C24', '#FFFFFF', 'stripes', 'KOE', '122'],
  ['leverkusen', 'Bayer Leverkusen', 'Bundesliga', 'Germany', 4.5, '#E32221', '#000000', 'halves', 'B04', '131'],
  ['mainz', 'Mainz 05', 'Bundesliga', 'Germany', 3.5, '#C3141E', '#FFFFFF', 'solid', 'M05', '2950'],
  ['gladbach', 'Borussia Mönchengladbach', 'Bundesliga', 'Germany', 4.0, '#000000', '#FFFFFF', 'solid', 'BMG', '268'],
  ['rb-leipzig', 'RB Leipzig', 'Bundesliga', 'Germany', 4.5, '#DD0741', '#FFFFFF', 'solid', 'RBL', '11420'],
  ['schalke', 'Schalke 04', 'Bundesliga', 'Germany', 3.5, '#004D9D', '#FFFFFF', 'solid', 'S04', '133'],
  ['stuttgart', 'VfB Stuttgart', 'Bundesliga', 'Germany', 4.0, '#E32219', '#FFFFFF', 'solid', 'VFB', '134'],
  ['union-berlin', 'Union Berlin', 'Bundesliga', 'Germany', 3.5, '#EB1923', '#FFFFFF', 'solid', 'FCU', '598'],
  ['werder-bremen', 'Werder Bremen', 'Bundesliga', 'Germany', 3.5, '#1D9053', '#FFFFFF', 'hoops', 'SVW', '137'],

  /* ─────────────────────────── Ligue 1 (16) ────────────────────────────── */
  ['auxerre', 'AJ Auxerre', 'Ligue 1', 'France', 3.5, '#FFFFFF', '#1B2C5C', 'solid', 'AJA', '172'],
  ['brest', 'Brest', 'Ligue 1', 'France', 3.5, '#E30613', '#FFFFFF', 'stripes', 'SB29', '6997'],
  ['le-havre', 'Le Havre', 'Ligue 1', 'France', 3.5, '#0B3B76', '#FFFFFF', 'solid', 'HAC', '3236'],
  ['lens', 'RC Lens', 'Ligue 1', 'France', 4.0, '#D71920', '#F6C900', 'stripes', 'RCL', '175'],
  ['lille', 'Lille', 'Ligue 1', 'France', 4.0, '#D71920', '#1B2C5C', 'solid', 'LOSC', '166'],
  ['lyon', 'Lyon', 'Ligue 1', 'France', 4.5, '#FFFFFF', '#DA001A', 'solid', 'OL', '167'],
  ['marseille', 'Marseille', 'Ligue 1', 'France', 4.5, '#FFFFFF', '#00A9E0', 'solid', 'OM', '176'],
  ['monaco', 'AS Monaco', 'Ligue 1', 'France', 4.5, '#E30613', '#FFFFFF', 'sash', 'ASM', '174'],
  ['nice', 'OGC Nice', 'Ligue 1', 'France', 4.0, '#E30613', '#000000', 'halves', 'OGCN', '2502'],
  ['psg', 'Paris Saint-Germain', 'Ligue 1', 'France', 5.0, '#004170', '#DA291C', 'solid', 'PSG', '160'],
  ['rennes', 'Stade Rennais', 'Ligue 1', 'France', 4.0, '#E30613', '#000000', 'solid', 'SRFC', '169'],
  ['strasbourg', 'Strasbourg', 'Ligue 1', 'France', 3.5, '#009FE3', '#FFFFFF', 'stripes', 'RCSA', '180'],
  ['toulouse', 'Toulouse', 'Ligue 1', 'France', 3.5, '#5A2C83', '#FFFFFF', 'solid', 'TFC', '179'],
  ['paris-fc', 'Paris FC', 'Ligue 1', 'France', 3.5, '#003A70', '#FFFFFF', 'solid', 'PFC', '6851'],
  ['nantes', 'Nantes', 'Ligue 1', 'France', 3.5, '#FCE100', '#00843D', 'solid', 'FCN', '165'],
  ['angers', 'Angers', 'Ligue 1', 'France', 3.5, '#000000', '#FFFFFF', 'stripes', 'SCO', '7868'],

  /* ───────────────────────── Rest of World (24) ─────────────────────────── */
  ['benfica', 'Benfica', 'Primeira Liga', 'Portugal', 4.5, '#E30613', '#FFFFFF', 'solid', 'SLB', '1929'],
  ['porto', 'FC Porto', 'Primeira Liga', 'Portugal', 4.5, '#0033A0', '#FFFFFF', 'stripes', 'FCP', '437'],
  ['sporting-cp', 'Sporting CP', 'Primeira Liga', 'Portugal', 4.5, '#00843D', '#FFFFFF', 'hoops', 'SCP', '2250'],
  ['braga', 'Braga', 'Primeira Liga', 'Portugal', 3.5, '#D71920', '#FFFFFF', 'solid', 'SCB', '2994'],
  ['ajax', 'Ajax', 'Eredivisie', 'Netherlands', 4.5, '#D2122E', '#FFFFFF', 'solid', 'AJA', '139'],
  ['psv', 'PSV', 'Eredivisie', 'Netherlands', 4.5, '#E30613', '#FFFFFF', 'solid', 'PSV', '148'],
  ['feyenoord', 'Feyenoord', 'Eredivisie', 'Netherlands', 4.5, '#E30613', '#000000', 'halves', 'FEY', '142'],
  ['az-alkmaar', 'AZ Alkmaar', 'Eredivisie', 'Netherlands', 3.5, '#E30613', '#FFFFFF', 'solid', 'AZ', '140'],
  ['galatasaray', 'Galatasaray', 'Süper Lig', 'Türkiye', 4.5, '#FDB912', '#A90432', 'halves', 'GAL', '432'],
  ['fenerbahce', 'Fenerbahçe', 'Süper Lig', 'Türkiye', 4.0, '#FFED00', '#002D72', 'stripes', 'FEN', '436'],
  ['besiktas', 'Beşiktaş', 'Süper Lig', 'Türkiye', 4.0, '#000000', '#FFFFFF', 'stripes', 'BES', '1895'],
  ['celtic', 'Celtic', 'Scottish Premiership', 'Scotland', 4.0, '#00843D', '#FFFFFF', 'hoops', 'CEL', '256'],
  ['rangers', 'Rangers', 'Scottish Premiership', 'Scotland', 4.0, '#1B458F', '#FFFFFF', 'solid', 'RAN', '257'],
  ['olympiacos', 'Olympiacos', 'Greek Super League', 'Greece', 4.0, '#D71920', '#FFFFFF', 'stripes', 'OLY', '435'],
  ['al-nassr', 'Al Nassr', 'Saudi Pro League', 'Saudi Arabia', 4.0, '#F7E900', '#0033A0', 'stripes', 'NAS', '817'],
  ['al-hilal', 'Al Hilal', 'Saudi Pro League', 'Saudi Arabia', 4.0, '#005AA7', '#FFFFFF', 'stripes', 'HIL', '929'],
  ['al-ittihad', 'Al Ittihad', 'Saudi Pro League', 'Saudi Arabia', 4.0, '#F7E900', '#000000', 'stripes', 'ITT', '2276'],
  ['al-ahli', 'Al Ahli', 'Saudi Pro League', 'Saudi Arabia', 4.0, '#0C8B51', '#FFFFFF', 'stripes', 'AHL', '8346'],
  ['inter-miami', 'Inter Miami', 'MLS', 'USA', 4.0, '#F7B5CD', '#000000', 'solid', 'MIA', '20232'],
  ['lafc', 'LAFC', 'MLS', 'USA', 4.0, '#000000', '#C39E6D', 'solid', 'LAFC', '18966'],
  ['boca-juniors', 'Boca Juniors', 'Liga Profesional', 'Argentina', 4.5, '#003399', '#F7B900', 'halves', 'CABJ', '5'],
  ['river-plate', 'River Plate', 'Liga Profesional', 'Argentina', 4.5, '#FFFFFF', '#D71920', 'sash', 'CARP', '16'],
  ['flamengo', 'Flamengo', 'Brasileirão', 'Brazil', 4.5, '#D71920', '#000000', 'stripes', 'FLA', '819'],
  ['palmeiras', 'Palmeiras', 'Brasileirão', 'Brazil', 4.5, '#006437', '#FFFFFF', 'solid', 'PAL', '2029'],

  /* ──────────────────────── National Teams (17) ────────────────────────── */
  ['argentina', 'Argentina', 'National Teams', 'Argentina', 5.0, '#75AADB', '#FFFFFF', 'stripes', 'ARG', 'c:arg'],
  ['brazil', 'Brazil', 'National Teams', 'Brazil', 5.0, '#FFDF00', '#009C3B', 'solid', 'BRA', 'c:bra'],
  ['france', 'France', 'National Teams', 'France', 5.0, '#002395', '#FFFFFF', 'solid', 'FRA', 'c:fra'],
  ['england', 'England', 'National Teams', 'England', 4.5, '#FFFFFF', '#CF081F', 'solid', 'ENG', 'c:eng'],
  ['spain', 'Spain', 'National Teams', 'Spain', 5.0, '#C60B1E', '#FFC400', 'stripes', 'ESP', 'c:esp'],
  ['germany', 'Germany', 'National Teams', 'Germany', 4.5, '#FFFFFF', '#000000', 'solid', 'GER', 'c:ger'],
  ['portugal', 'Portugal', 'National Teams', 'Portugal', 4.5, '#DA291C', '#006600', 'halves', 'POR', 'c:por'],
  ['italy', 'Italy', 'National Teams', 'Italy', 4.5, '#0066B2', '#FFFFFF', 'solid', 'ITA', 'c:ita'],
  ['netherlands', 'Netherlands', 'National Teams', 'Netherlands', 4.5, '#F36C21', '#FFFFFF', 'solid', 'NED', 'c:ned'],
  ['belgium', 'Belgium', 'National Teams', 'Belgium', 4.5, '#E30613', '#FDDA24', 'stripes', 'BEL', 'c:bel'],
  ['croatia', 'Croatia', 'National Teams', 'Croatia', 4.5, '#FFFFFF', '#FF0000', 'halves', 'CRO', 'c:cro'],
  ['morocco', 'Morocco', 'National Teams', 'Morocco', 4.5, '#C1272D', '#006233', 'solid', 'MAR', 'c:mar'],
  ['usa', 'United States', 'National Teams', 'USA', 4.0, '#002D72', '#D71920', 'stripes', 'USA', 'c:usa'],
  ['mexico', 'Mexico', 'National Teams', 'Mexico', 4.0, '#006847', '#FFFFFF', 'stripes', 'MEX', 'c:mex'],
  ['japan', 'Japan', 'National Teams', 'Japan', 4.0, '#000555', '#FFFFFF', 'solid', 'JPN', 'c:jpn'],
  ['uruguay', 'Uruguay', 'National Teams', 'Uruguay', 4.0, '#75AADB', '#FFFFFF', 'stripes', 'URU', 'c:uru'],
  ['senegal', 'Senegal', 'National Teams', 'Senegal', 4.0, '#00853F', '#FDEF42', 'stripes', 'SEN', 'c:sen']
];

const TEAMS = TEAM_ROWS.map(([id, name, league, country, stars, primaryColor, secondaryColor, pattern, initials, crest]) => ({
  id,
  name,
  league,
  country,
  stars,
  primaryColor,
  secondaryColor,
  pattern,
  initials,
  logoUrl: crest
    ? crest.startsWith('c:')
      ? `${NATION_CREST_BASE}${crest.slice(2)}.png`
      : `${CLUB_CREST_BASE}${crest}.png`
    : undefined
}));

const TEAM_BY_ID = Object.fromEntries(TEAMS.map((team) => [team.id, team]));
