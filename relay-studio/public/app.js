const $ = id => document.getElementById(id);
const source = $("source"), run = $("run"), status = $("status");
const groups = [["decisions","Decisions"],["actions","Action items"],["questions","Open questions"]];
const sample = `Maya: We agreed to launch the pilot on Friday.
Leo: I'll send the onboarding guide by Thursday afternoon.
Sam: Do we have a support contact for the pilot?
Maya: The team approved the smaller cohort.
Leo: I will collect feedback after the first session.`;
const empty = $("results").firstElementChild.cloneNode(true);
let brief;
function element(tag, value, css) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (css) node.className = css;
  return node;
}
const wave = document.querySelector(".wave");
for (let i = 0; i < 60; i++) {
  const bar = document.createElement("i");
  bar.style.height = (5 + Math.abs(Math.sin(i*.21)*Math.cos(i*.47))*91)+"%";
  wave.append(bar);
}
fetch("/health").then(r => r.json()).then(data => $("engine").textContent = data.engine)
  .catch(() => $("engine").textContent = "Offline");
function reset() {
  brief = null;
  $("count").textContent = source.value.length.toLocaleString()+" / 30,000";
  $("export").disabled = true;
  run.disabled = !source.value.trim();
  $("results").replaceChildren(empty);
  $("subtitle").textContent = "Findings appear with their source line numbers.";
  status.textContent = "";
}
source.addEventListener("input", reset);
$("sample").onclick = () => {
  if (source.value.trim() && !window.confirm("Replace this transcript with the sample?")) return;
  source.value = sample; reset(); source.focus();
};
run.onclick = async () => {
  run.disabled = source.readOnly = $("sample").disabled = true;
  status.textContent = "Analyzing transcript…";
  try {
    const response = await fetch("/api/brief",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({transcript:source.value})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    $("results").replaceChildren(...groups.map(([key,title]) => {
      const section = element("section","","group");
      section.append(element("h3",title+" · "+data[key].length));
      const list = element("ul","");
      for (const item of data[key]) {
        const row = element("li","");
        row.append(element("span","L"+item.id,"ref"),element("span",item.text));
        list.append(row);
      }
      section.append(data[key].length ? list : element("p","No matching evidence.","hint"));
      return section;
    }));
    brief = data;
    $("subtitle").textContent = data.lineCount+" source lines reviewed · "+data.engine;
    $("export").disabled = false;
    status.textContent = "Brief ready.";
  } catch (error) { status.textContent = error.message || "Unable to generate brief."; }
  finally { run.disabled = source.readOnly = $("sample").disabled = false; }
};
$("export").onclick = () => {
  if (!brief) return;
  const markdown = ["# Session brief", ...groups.flatMap(([key,title]) => ["","## "+title,"",
    ...(brief[key].length ? brief[key].map(x => "- [L"+x.id+"] "+x.text) : ["No matching evidence."])])].join("\n");
  const url = URL.createObjectURL(new Blob([markdown],{type:"text/markdown"}));
  const a = document.createElement("a"); a.href=url; a.download="session-brief.md"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
reset();
