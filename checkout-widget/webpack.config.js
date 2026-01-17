import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default {
  entry: './src/sdk/PaymentGateway.js', //
  output: {
    path: path.resolve(__dirname, 'dist'), //
    filename: 'checkout.js', //
    library: {
      name: 'PaymentGateway', // The global variable name
      type: 'window', // Exposes the library to the window object
      export: 'default', // MANDATORY: Maps the 'default' export of your JS file directly to the window.PaymentGateway constructor
    },
  },
  module: {
    rules: [
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"], // Injects your styles.css into the bundle
      },
    ],
  },
  mode: 'production',
};