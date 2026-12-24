var val = parseFloat(msg.payload);
if (!isNaN(val)) {
    var min = Math.min(20, Math.floor(val / 10) * 10);
    var max = Math.max(100, Math.ceil(val / 10) * 10);
    msg.ui_control = { min: min, max: max };
}
return msg;
