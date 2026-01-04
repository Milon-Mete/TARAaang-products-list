const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();

// --- Middleware ---
app.use(cors());
app.use(express.json()); 

// --- MongoDB Connection ---
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/inventoryDB')
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.error('❌ MongoDB Connection Error:', err));

// --- Mongoose Schema ---
const ProductSchema = new mongoose.Schema({
    name: { type: String, required: true,unique: true,trim: true },
    category: { type: String, default: "General" },
    description: { type: String, default: "" },
    pricingMode: { type: String, enum: ['per_item', 'per_area', 'per_length', 'per_weight'], default: 'per_item' },
    unitLabel: { type: String, default: "pc" },
    basePrice: { type: Number, default: 0 }, // Will be auto-calculated
    variants: [{
        variety: { type: String, default: "Standard" },
        color: { type: String, default: "" },
        height: { type: String, default: "" },
        price: { type: Number, default: 0 },
        countInStock: { type: Number, default: 0 },
        packageWeight: { type: Number, default: 0 }
    }]
}, { timestamps: true });

// Note: You named the collection 'Productgarden' in your code
const Product = mongoose.model('Productgarden', ProductSchema);

// --- Helper Function ---
// Calculates minimum price from an array of variants
const calculateBasePrice = (variants) => {
    if (!variants || !Array.isArray(variants) || variants.length === 0) {
        return 0;
    }
    // Extract prices, convert to Number, filter out invalid numbers
    const prices = variants.map(v => Number(v.price)).filter(p => !isNaN(p));
    
    if (prices.length === 0) return 0;
    return Math.min(...prices); // Returns the lowest price
};

// --- Routes ---

/**
 * @route   POST /api/products
 * @desc    Create a new product (Auto-calculates basePrice)
 */
/**
 * @route   POST /api/products
 */
app.post('/api/products', async (req, res) => {
    try {
        if (!req.body.name) {
            return res.status(400).json({ success: false, message: "Product 'name' is required." });
        }

        // Auto-calculate basePrice
        req.body.basePrice = calculateBasePrice(req.body.variants);

        const newProduct = new Product(req.body);
        const savedProduct = await newProduct.save();

        res.status(201).json({ 
            success: true, 
            message: "Product created successfully", 
            data: savedProduct 
        });

    } catch (error) {
        // --- DUPLICATE CHECK ---
        if (error.code === 11000) {
            return res.status(400).json({ 
                success: false, 
                message: "A product with this name already exists!" 
            });
        }
        
        console.error("Error:", error);
        res.status(500).json({ success: false, message: "Server Error", error: error.message });
    }
});

/**
 * @route   GET /api/products
 */
app.get('/api/products', async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 });
        res.json(products);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * @route   GET /api/products/:id
 */
app.get('/api/products/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Product not found" });
        res.json(product);
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * @route   PUT /api/products/:id
 * @desc    Update product (Auto-updates basePrice if variants change)
 */
app.put('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ message: "Invalid ID" });

        // If the update includes new variants, recalculate basePrice
        if (req.body.variants) {
            req.body.basePrice = calculateBasePrice(req.body.variants);
        }

        const updatedProduct = await Product.findByIdAndUpdate(
            id,
            req.body, 
            { new: true, runValidators: true }
        );

        if (!updatedProduct) return res.status(404).json({ message: "Product not found" });

        res.json({ success: true, message: "Product updated", data: updatedProduct });
    } catch (error) {
        res.status(500).json({ success: false, message: "Update Failed", error: error.message });
    }
});

/**
 * @route   DELETE /api/products/:id
 */
app.delete('/api/products/:id', async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ message: "Invalid ID" });

        await Product.findByIdAndDelete(id);
        res.json({ success: true, message: "Product deleted" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// --- Start Server ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
});