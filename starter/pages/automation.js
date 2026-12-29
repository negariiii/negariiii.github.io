class AutomationPage {
  constructor(page) {
    this.page = page;
    this.email = page.getByTestId('sample-email');
    this.role = page.getByTestId('sample-role');
    this.status = page.getByTestId('contact-status');
    this.tableStatus = page.getByTestId('table-status');
  }

  async open() {
    await this.page.goto('/lab.html?lab=automation');
  }

  async saveContact(email, role) {
    await this.email.fill(email);
    await this.role.selectOption(role);
    await this.page.getByTestId('save-contact').click();
  }
}

module.exports = { AutomationPage };
