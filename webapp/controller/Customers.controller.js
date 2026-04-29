sap.ui.define([
  "o2c/prototype/controller/BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/m/Dialog",
  "sap/m/Button",
  "sap/m/Label",
  "sap/m/Input",
  "sap/m/Select",
  "sap/ui/core/Item",
  "sap/ui/layout/form/SimpleForm"
], function (BaseController, JSONModel, Dialog, Button, Label, Input, Select, Item, SimpleForm) {
  "use strict";

  function _isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || "")); }

  return BaseController.extend("o2c.prototype.controller.Customers", {
    onInit: function () {
      var vm = new JSONModel({ canEdit: this.userHasRole("SALES") });
      this.getView().setModel(vm, "cust");
      this.getModel("app").attachPropertyChange(function () {
        vm.setProperty("/canEdit", this.userHasRole("SALES"));
      }.bind(this));
    },

    _getSelectedIndex: function () {
      var tbl = this.getView.byId("tblCustomers");
      var item = tbl.getSelectedItem();
      if (!item) { return -1; }
      var ctx = item.getBindingContext("main");
      var path = ctx.getPath(); // /customers/0
      return Number(path.split("/").pop());
    },

    onCreate: function () {
      this._openDialog("CREATE");
    },

    onEdit: function () {
      var idx = this._getSelectedIndex();
      if (idx < 0) { return this.info("Select a customer first."); }
      this._openDialog("EDIT", idx);
    },

    onDelete: function () {
      var idx = this._getSelectedIndex();
      if (idx < 0) { return this.info("Select a customer first."); }
      this.confirm("Delete selected customer?", function () {
        var oMain = this.getModel("main");
        var a = oMain.getProperty("/customers") || [];
        a.splice(idx, 1);
        oMain.setProperty("/customers", a);
        this.toast("Customer deleted");
      }.bind(this));
    },

    _openDialog: function (mode, idx) {
      var oMain = this.getModel("main");
      var data = {
        customerId: "",
        customerName: "",
        email: "",
        phone: "",
        address: "",
        creditLimit: 0,
        usedCredit: 0,
        status: "ACTIVE"
      };

      if (mode === "EDIT") {
        data = Object.assign({}, (oMain.getProperty("/customers/" + idx) || data));
      } else {
        data.customerId = "C" + String(Number(oMain.getProperty("/meta/seq/customer") || 1000) + 1);
      }

      var vm = new JSONModel({ mode: mode, data: data, vs: {} });

      var dlg = new Dialog({
        title: mode === "CREATE" ? "Create Customer" : "Edit Customer",
        contentWidth: "42rem",
        content: [
          new SimpleForm({
            editable: true,
            layout: "ResponsiveGridLayout",
            content: [
              new Label({ text: "Customer ID" }),
              new Input({ value: "{vm>/data/customerId}", editable: false }),

              new Label({ text: "Customer Name" }),
              new Input({ value: "{vm>/data/customerName}", required: true, valueState: "{vm>/vs/customerName}" }),

              new Label({ text: "Email" }),
              new Input({ value: "{vm>/data/email}", required: true, valueState: "{vm>/vs/email}" }),

              new Label({ text: "Phone" }),
              new Input({ value: "{vm>/data/phone}", valueState: "{vm>/vs/phone}" }),

              new Label({ text: "Address" }),
              new Input({ value: "{vm>/data/address}", valueState: "{vm>/vs/address}" }),

              new Label({ text: "Credit Limit" }),
              new Input({ value: "{vm>/data/creditLimit}", type: "Number", required: true, valueState: "{vm>/vs/creditLimit}" }),

              new Label({ text: "Used Credit" }),
              new Input({ value: "{vm>/data/usedCredit}", type: "Number", editable: false }),

              new Label({ text: "Status" }),
              new Select({
                selectedKey: "{vm>/data/status}",
                items: [
                  new Item({ key: "ACTIVE", text: "ACTIVE" }),
                  new Item({ key: "INACTIVE", text: "INACTIVE" })
                ]
              })
            ]
          })
        ],
        beginButton: new Button({
          text: "Save",
          type: "Emphasized",
          press: function () {
            var d = vm.getProperty("/data");
            var vs = {};

            if (!d.customerName) { vs.customerName = "Error"; }
            if (!_isEmail(d.email)) { vs.email = "Error"; }
            if (Number(d.creditLimit) < 0) { vs.creditLimit = "Error"; }

            vm.setProperty("/vs", vs);
            if (Object.keys(vs).length) { return this.error("Please fix validation errors."); }

            if (mode === "CREATE") {
              // bump seq for customer and commit
              this.getModel("main").setProperty("/meta/seq/customer", Number(String(d.customerId).replace("C","")));
              var a = oMain.getProperty("/customers") || [];
              a.push(d);
              oMain.setProperty("/customers", a);
              this.toast("Customer created");
            } else {
              oMain.setProperty("/customers/" + idx, d);
              this.toast("Customer updated");
            }
            dlg.close();
          }.bind(this)
        }),
        endButton: new Button({
          text: "Cancel",
          press: function () { dlg.close(); }
        }),
        afterClose: function () { dlg.destroy(); }
      });

      dlg.setModel(vm, "vm");
      dlg.open();
    }
  });
});