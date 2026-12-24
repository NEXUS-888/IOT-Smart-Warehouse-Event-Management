var sc = global.get("shelfConfig") || { s1Id: "Shelf 1", s1Drug: "Vaccines", s2Id: "Shelf 2", s2Drug: "Narcotics" };
if (msg.topic === "s1Id") sc.s1Id = msg.payload;
if (msg.topic === "s1Drug") sc.s1Drug = msg.payload;
if (msg.topic === "s2Id") sc.s2Id = msg.payload;
if (msg.topic === "s2Drug") sc.s2Drug = msg.payload;
global.set("shelfConfig", sc);
return null;
