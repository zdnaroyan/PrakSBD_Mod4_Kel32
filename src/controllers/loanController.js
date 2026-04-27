import { LoanModel } from '../models/loanModel.js';

export const LoanController = {
  async createLoan(req, res) {
    const { book_id, member_id, due_date } = req.body;

    try {
      const loan = await LoanModel.createLoan(book_id, member_id, due_date);

      res.status(201).json({
        message: 'Peminjaman berhasil dicatat!',
        data: loan
      });
    } catch (err) {
      res.status(400).json({
        error: err.message
      });
    }
  },

  async getLoans(req, res) {
    try {
      const loans = await LoanModel.getAllLoans();
      res.json(loans);
    } catch (err) {
      res.status(500).json({
        error: err.message
      });
    }
  },

  async getTopBorrowers(req, res) {
    try {
      const topBorrowers = await LoanModel.getTopBorrowers();

      const data = topBorrowers.map((item) => ({
        member: {
          id: item.id,
          full_name: item.full_name,
          email: item.email,
          member_type: item.member_type,
          joined_at: item.joined_at
        },
        total_loans: item.total_loans,
        favorite_book: item.favorite_book,
        last_loan_date: item.last_loan_date
      }));

      res.status(200).json({
        message: 'Top 3 peminjam berhasil diambil.',
        data: data
      });
    } catch (err) {
      res.status(500).json({
        error: err.message
      });
    }
  }
};