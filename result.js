const latest = JSON.parse(localStorage.getItem("haa_latest_submission") || "null");
const $ = id => document.getElementById(id);
const sheet = $("resultSheet");
$("downloadBtn").addEventListener("click", () => window.print());

if (!latest) {
  sheet.classList.add("hidden");
  $("emptyState").classList.remove("hidden");
} else {
  const candidate = latest.candidate || {};
  const sections = Object.values(latest.sections || {});
  const isFullJamb = latest.examType === "medical" || latest.examType === "engineering";
  const subjectRows = sections.map(section => {
    const mark = section.questionCount ? (section.correct / section.questionCount) * 100 : 0;
    return {...section, mark};
  });
  const total = isFullJamb
    ? subjectRows.reduce((sum, section) => sum + section.mark, 0)
    : (subjectRows[0]?.mark || 0);
  const maxTotal = isFullJamb ? 400 : 100;
  const percentage = isFullJamb ? total / 4 : total;
  const ranked = [...subjectRows].sort((a,b) => b.mark - a.mark);
  const strongest = ranked[0];
  const focus = ranked[ranked.length - 1];

  $("candidateName").textContent = candidate.name || "Not provided";
  $("candidatePhone").textContent = candidate.phone || "Not provided";
  $("examCombination").textContent = subjectRows.map(s => s.label).join(", ") || latest.title || "—";
  $("totalScore").textContent = Number.isInteger(total) ? String(total) : total.toFixed(1);
  $("totalScale").textContent = `/ ${maxTotal}`;
  $("overallPercentage").textContent = `Overall Percentage: ${percentage.toFixed(1)}%`;
  $("performanceBadge").textContent = performanceLabel(percentage);
  $("resultStatus").textContent = "EXAMINATION COMPLETED";
  $("submittedAt").textContent = `Submitted: ${new Date(latest.submittedAt).toLocaleString()}`;
  $("strongestSubject").textContent = strongest ? `${strongest.label} (${strongest.mark.toFixed(1)}/100)` : "—";
  $("focusSubject").textContent = focus ? `${focus.label} (${focus.mark.toFixed(1)}/100)` : "—";
  $("verificationCode").textContent = `HAA-${String(latest.id || Date.now()).replace(/[^a-zA-Z0-9-]/g, "").toUpperCase()}`;

  const host = $("subjectResults");
  host.innerHTML = subjectRows.map(section => {
    const grade = gradeFor(section.mark);
    return `<tr><td>${safe(section.label)}</td><td>100</td><td>${section.mark.toFixed(1)}</td><td class="grade-${grade.letter.toLowerCase()}">${grade.letter}</td><td>${grade.remark}</td></tr>`;
  }).join("");
}

function gradeFor(mark) {
  if (mark >= 70) return {letter:"A", remark:"Distinction"};
  if (mark >= 60) return {letter:"B", remark:"Very Good"};
  if (mark >= 50) return {letter:"C", remark:"Credit"};
  if (mark >= 45) return {letter:"D", remark:"Pass"};
  return {letter:"F", remark:"Needs Improvement"};
}
function performanceLabel(mark) {
  if (mark >= 70) return "Distinction Performance";
  if (mark >= 60) return "Very Good Performance";
  if (mark >= 50) return "Good — Keep Improving";
  if (mark >= 45) return "Pass — More Practice Needed";
  return "Further Preparation Recommended";
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
