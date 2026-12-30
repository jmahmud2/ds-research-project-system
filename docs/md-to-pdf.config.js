const path = require("path");

module.exports = {
  stylesheet: [path.join(__dirname, "pdf.css")],
  pdf_options: {
    format: "A4",
    margin: { top: "20mm", bottom: "18mm", left: "18mm", right: "18mm" },
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<div></div>",
    footerTemplate:
      '<div style="font-size:8pt;width:100%;text-align:center;color:#64748b;font-family:Calibri,Segoe UI,sans-serif;padding:0 18mm 2mm;">DS Research Project System &nbsp;·&nbsp; Department of Data Science, City University of Hong Kong &nbsp;·&nbsp; <span class="pageNumber"></span></div>',
  },
};
