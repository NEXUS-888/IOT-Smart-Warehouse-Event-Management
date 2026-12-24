if (!msg.payload || !msg.payload.drug) return null;
var drug = String(msg.payload.drug).trim();
msg.url = "https://api.fda.gov/drug/label.json?search=openfda.generic_name:\"" + encodeURIComponent(drug) + "\"+AND+_exists_:storage_and_handling&limit=1";
return [msg, { payload: "Fetching OpenFDA data for " + drug + "..." }];
