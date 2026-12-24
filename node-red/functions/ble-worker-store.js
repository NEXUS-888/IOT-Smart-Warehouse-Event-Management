global.set("bleRegWorker", msg.payload);
node.status({fill: "blue", shape: "dot", text: "Worker: " + msg.payload});
return msg;
