sap.ui.define([], function () {
  "use strict";

  function _stateForStatus(s) {
    switch (s) {
      case "ACTIVE": return "Success";
      case "INACTIVE": return "None";
      case "APPROVED": return "Success";
      case "REJECTED": return "Error";
      case "PENDING":
      case "PENDING_CREDIT":
      case "REQUIRES_APPROVAL":
        return "Warning";
      case "OPEN": return "Warning";
      case "PAID": return "Success";
      case "OVERDUE": return "Error";
      default: return "None";
    }
  }

  return {
    statusState: function (s) {
      return _stateForStatus(s);
    },
    money: function (n) {
      n = Number(n || 0);
      return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  };
});