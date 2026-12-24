var val = parseFloat(msg.payload);
if (!isNaN(val)) {
    var min = Math.min(15, Math.floor(val / 5) * 5);
    var max = Math.max(40, Math.ceil(val / 5) * 5);
    msg.ui_control = { min: min, max: max };
}
return msg;
