// config/db.js
const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('MongoDB Atlas conectado');
    } catch (error) {
        console.error('Error de conexión:', error.message);
        process.exit(1);
    }
};

module.exports = connectDB;

// models/Actividad.js
const actividadSchema = new mongoose.Schema({
    usuarioId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Usuario',
        required: true
    },
    tipo: {
        type: String,
        enum: ['transporte', 'electricidad', 'alimentacion', 'residuos'],
        required: true
    },
    detalles: {
        // Para transporte
        vehiculo: { type: String, enum: ['auto', 'moto', 'bus', 'bici'] },
        distanciaKm: { type: Number, min: 0 },
        combustible: { type: String, enum: ['nafta', 'diesel', 'electrico'] },
        // Para electricidad
        consumoKwh: { type: Number, min: 0 },
        // Para alimentacion
        tipoComida: { type: String, enum: ['carne', 'vegetariano', 'vegano'] },
        // Para residuos
        kgResiduos: { type: Number, min: 0 }
    },
    ubicacion: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: {
            type: [Number],
            required: true,
            validate: {
            validator: function(coords) {
                return coords.length === 2 &&
                coords[0] >= -180 && coords[0] <= 180 &&
                coords[1] >= -90 && coords[1] <= 90;
            },
            message: 'Coordenadas inválidas'
            }
        }
    },
    huellaCO2: { type: Number, default: 0 },
    fecha: { type: Date, default: Date.now }
});
// Índice geoespacial (OBLIGATORIO para consultas $near)
actividadSchema.index({ ubicacion: '2dsphere' });
// CALCULO AUTOMATICO antes de guardar
actividadSchema.pre('save', function(next) {
    let co2 = 0;

    switch(this.tipo) {
        case 'transporte':
            if (this.detalles.vehiculo === 'auto') co2 = this.detalles.distanciaKm * 0.12;
            if (this.detalles.vehiculo === 'moto') co2 = this.detalles.distanciaKm * 0.06;

            if (this.detalles.vehiculo === 'bus') co2 = this.detalles.distanciaKm * 0.03;
            break;
        case 'electricidad':
            co2 = this.detalles.consumoKwh * 0.4;
            break;
            case 'alimentacion':
            if (this.detalles.tipoComida === 'carne') co2 = 7.2;
            if (this.detalles.tipoComida === 'vegetariano') co2 = 2.5;
            if (this.detalles.tipoComida === 'vegano') co2 = 1.5;
            break;
        case 'residuos':
            co2 = this.detalles.kgResiduos * 2.0;
            break;
    }

    this.huellaCO2 = co2;
    next();
});
module.exports = mongoose.model('Actividad', actividadSchema);