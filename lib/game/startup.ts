/* 탈출할 때마다 무작위로 정해지는 창업 아이템과 결과 공유 문구. */

export interface Startup {
  emoji: string;
  /** 회사 이름 */
  company: string;
  /** 무엇을 하는 회사인지 한 줄 */
  pitch: string;
  /** 투자 유치 도장 문구 */
  funding: string;
  /** 명함 아래 한 줄 */
  perk: string;
}

export const STARTUPS: readonly Startup[] = [
  { emoji: "🦜", company: "(주)받아적는앵무새", pitch: "회의록을 대신 써 주는 앵무새", funding: "시리즈 A\n100억 유치!", perk: "회의는 앵무새가, 나는 산책" },
  { emoji: "🪴", company: "(주)식물상담소", pitch: "AI 반려식물 고민 상담", funding: "시드 투자\n50억 유치!", perk: "몬스테라도 번아웃이 옵니다" },
  { emoji: "🛡️", company: "칼퇴손해보험", pitch: "6시 정각 퇴근 보장 보험", funding: "시리즈 B\n300억 유치!", perk: "야근 1분당 보험금 지급" },
  { emoji: "🙈", company: "(주)일하는척", pitch: "모니터에 띄우는 바쁜 척 화면 구독", funding: "시리즈 A\n120억 유치!", perk: "엑셀 화면 1,000종 보유" },
  { emoji: "🍜", company: "야식로켓", pitch: "야근 감지 자동 야식 배달", funding: "시리즈 C\n500억 유치!", perk: "사무실 불이 켜지면 출발" },
  { emoji: "🧾", company: "(주)사직서디자인", pitch: "감동적인 사직서 대필", funding: "시드 투자\n30억 유치!", perk: "팀장님 울리기 성공률 97%" },
  { emoji: "🐈", company: "냥이출근", pitch: "고양이가 대신 출근해 주는 서비스", funding: "시리즈 A\n80억 유치!", perk: "출근 시간: 고양이 마음대로" },
  { emoji: "☕", company: "(주)커피수혈", pitch: "회의 5분 전 자동 커피 배달", funding: "시리즈 B\n250억 유치!", perk: "카페인 정맥 주사 특허 출원" },
  { emoji: "📵", company: "(주)퇴근후연락금지", pitch: "6시 이후 단톡방 자동 차단기", funding: "시리즈 A\n150억 유치!", perk: "읽씹 면책 기능 탑재" },
  { emoji: "🪑", company: "회의실헌터", pitch: "빈 회의실 자동 선점 봇", funding: "시드 투자\n40억 유치!", perk: "회의실 점유율 업계 1위" },
  { emoji: "🦆", company: "(주)고무오리개발", pitch: "듣기만 해도 버그가 고쳐지는 오리", funding: "시리즈 A\n90억 유치!", perk: "꽥. 그게 다예요" },
  { emoji: "🧘", company: "월요병클리닉", pitch: "월요일 아침 전용 명상 앱", funding: "시리즈 B\n200억 유치!", perk: "일요일 밤 9시 자동 실행" },
  { emoji: "🎭", company: "(주)대신혼나드림", pitch: "보고 자리에 대신 서 주는 배우 파견", funding: "시리즈 A\n110억 유치!", perk: "표정 연기 경력 20년" },
  { emoji: "🛸", company: "점심메뉴우주국", pitch: "AI가 정해 주는 오늘의 점심", funding: "시리즈 C\n700억 유치!", perk: "\"아무거나\" 해석 정확도 99%" },
];

export function pickStartup(rng: () => number = Math.random): Startup {
  return STARTUPS[Math.min(STARTUPS.length - 1, Math.floor(rng() * STARTUPS.length))];
}

export function shareText({
  name, score, title, rank, startup, url,
}: { name: string; score: number; title: string; rank?: number; startup: Startup; url: string }): string {
  const rankPart = rank ? ` · 지금 ${rank}위` : "";
  return [
    "🚪 김대리의 대탈출",
    `${name}님이 회사를 탈출해 ${startup.company} 창업에 성공했습니다! ${startup.emoji}`,
    `(${startup.pitch})`,
    `${title} · ${score.toLocaleString("ko-KR")}점${rankPart}`,
    `나도 탈출하기 👉 ${url}`,
  ].join("\n");
}
