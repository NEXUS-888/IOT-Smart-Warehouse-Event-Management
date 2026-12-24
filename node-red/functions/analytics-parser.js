var workerStats = global.get("workerStats") || {};
var shelfStats = global.get("shelfStats") || {};
var sc = global.get("shelfConfig") || {s1Id:"Shelf 1",s2Id:"Shelf 2"};
msg.payload = { workerStats: workerStats, shelfStats: shelfStats, shelfConfig: sc };
return msg;
