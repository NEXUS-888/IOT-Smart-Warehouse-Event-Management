global.set("bleRegName", msg.payload);
node.status({fill: "blue", shape: "dot", text: "Name: " + msg.payload});
return msg;
