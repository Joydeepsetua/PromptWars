// Synthetic project updates for demonstrating gaps and the difference between volume and outcomes.
export function sampleProjects(year: number) {
  const rows: [string, string, string, number, string][] = [
    ["01-10", "Survey the site", "Completed", 120, "Research"],
    ["02-08", "Interview neighbours", "Completed", 180, "Research"],
    ["02-18", "Build prototype", "Completed", 300, "Design"],
    ["03-22", "Test irrigation", "Blocked", 90, "Testing"],
    ["04-04", "Review soil samples", "Completed", 90, "Research"],
    ["05-18", "Revise the planting plan", "Completed", 180, "Design"],
    ["06-01", "Trial beds", "In progress", 180, "Testing"],
    ["06-20", "Water supply", "Delayed", 60, "Operations"],
    ["07-01", "Order tools", "In progress", 40, "Operations"],
    ["07-04", "Recruit volunteers", "In progress", 60, "Community"],
    ["07-12", "Request permit", "Blocked", 60, "Operations"],
    ["07-23", "Approve garden layout", "Completed", 180, "Design"],
    ["08-09", "Open the garden", "Completed", 480, "Community"],
    ["08-22", "Hand over maintenance", "Completed", 120, "Operations"],
    ["10-02", "Collect harvest data", "Completed", 150, "Research"],
    ["11-19", "Community review", "Completed", 90, "Community"],
    ["12-04", "Publish season report", "Completed", 180, "Research"],
  ];
  return rows.map(([day, task, status, minutes, category]) => ({
    date: year + "-" + day,
    project: "Garden",
    task,
    status,
    minutes,
    category,
  }));
}
