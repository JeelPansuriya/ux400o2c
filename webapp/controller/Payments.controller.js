sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
  "use strict";

  function _today() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, "0");
    var dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mm + "-" + dd;
  }

  return BaseController.extend("o2c.prototype.controller.Payments", {
    onInit: function () {
      this._vm = new JSONModel({
        canPost: this.userHasRole("AR"),
        openInvoices: [],
        form: { invoiceId: "", amountPaid: "", paymentDate: _today(), paymentMode: "BANK" },
        vs: { amountPaid: "None" }
      });
      this.getView().setModel(this._vm, "pay");

      this.getModel("app").attachPropertyChange(function () {
        this._vm.setProperty("/canPost", this.userHasRole("AR"));
      }.bind(this));

      this._refresh();
      this.getModel("main").attachPropertyChange(this._refresh.bind(this));
    },

    _sumPaid: function (invoiceId) {
      var pays = this.getModel("main").getProperty("/payments") || [];
      return pays.filter(p => p.invoiceId === invoiceId).reduce((a, x) => a + Number(x.amountPaid || 0), 0);
    },

    _refresh: function () {
      var oMain = this.getModel("main");
      var invoices = oMain.getProperty("/invoices") || [];

      var open = invoices
        .filter(i => i.invoiceStatus === "OPEN" || i.invoiceStatus === "OVERDUE")
        .map(function (i) {
          var paid = this._sumPaid(i.invoiceId);
          var remaining = Math.max(0, Number(i.amount || 0) - paid);
          return {
            invoiceId: i.invoiceId,
            orderId: i.orderId,
            amount: Number(i.amount || 0).toFixed(2),
            paid: paid.toFixed(2),
            remaining: remaining.toFixed(2),
            remainingState: remaining === 0 ? "Success" : "Warning",
            dueDate: i.dueDate,
            invoiceStatus: i.invoiceStatus
          };
        }.bind(this));

      this._vm.setProperty("/openInvoices", open);

      // keep form invoiceId consistent if invoice got paid
      var invId = this._vm.getProperty("/form/invoiceId");
      if (invId && !open.some(x => x.invoiceId === invId)) {
        this._vm.setProperty("/form/invoiceId", "");
        this._vm.setProperty("/form/amountPaid", "");
      }
    },

    onSelectInvoice: function (oEvent) {
      var item = oEvent.getParameter("listItem");
      if (!item) { return; }
      var inv = item.getBindingContext("pay").getObject();
      this._vm.setProperty("/form/invoiceId", inv.invoiceId);
      this._vm.setProperty("/form/amountPaid", inv.remaining); // default full remaining
      this._vm.setProperty("/vs/amountPaid", "None");
    },

    onPostPayment: function () {
      if (!this.userHasRole("AR")) { return this.error("Not authorized (AR role required)."); }

      var form = this._vm.getProperty("/form");
      var invoiceId = form.invoiceId;
      var amt = Number(form.amountPaid || 0);

      var vs = { amountPaid: "None" };
      if (!invoiceId) { return this.error("Select an invoice first."); }
      if (amt <= 0) { vs.amountPaid = "Error"; }

      this._vm.setProperty("/vs", vs);
      if (vs.amountPaid === "Error") { return this.error("Amount Paid must be > 0."); }

      var oMain = this.getModel("main");
      var invoices = oMain.getProperty("/invoices") || [];
      var invIdx = invoices.findIndex(i => i.invoiceId === invoiceId);
      if (invIdx < 0) { return this.error("Invoice not found."); }

      var inv = invoices[invIdx];
      var paid = this._sumPaid(invoiceId);
      var remaining = Number(inv.amount || 0) - paid;

      if (amt > remaining) { return this.error("Payment exceeds remaining amount (" + remaining.toFixed(2) + ")."); }

      this.confirm("Post payment " + amt.toFixed(2) + " for " + invoiceId + "?", function () {
        var pays = oMain.getProperty("/payments") || [];
        pays.push({
          paymentId: this.nextId("PY", "payment", 4),
          invoiceId: invoiceId,
          amountPaid: Number(amt.toFixed(2)),
          paymentDate: form.paymentDate || _today(),
          paymentMode: form.paymentMode || "BANK",
          paymentStatus: "POSTED"
        });
        oMain.setProperty("/payments", pays);

        // update invoice status if fully paid
        var newPaid = paid + amt;
        if (newPaid >= Number(inv.amount || 0)) {
          inv.invoiceStatus = "PAID";
          invoices[invIdx] = inv;
          oMain.setProperty("/invoices", invoices);

          // release credit on full payment (reduce usedCredit)
          var orders = oMain.getProperty("/orders") || [];
          var order = orders.find(o => o.orderId === inv.orderId);
          if (order) {
            var customers = oMain.getProperty("/customers") || [];
            var cIdx = customers.findIndex(c => c.customerId === order.customerId);
            if (cIdx >= 0) {
              customers[cIdx].usedCredit = Math.max(0, Number(customers[cIdx].usedCredit || 0) - Number(inv.amount || 0));
              oMain.setProperty("/customers", customers);
            }
          }
        }

        this.toast("Payment posted");
        this._vm.setProperty("/form/amountPaid", "");
        this._refresh();
      }.bind(this));
    }
  });
});